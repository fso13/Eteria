import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { strFromU8, unzipSync } from 'fflate';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function isUp(url) {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  const preferred = process.env.BASE_URL || 'http://127.0.0.1:5183';
  if (await isUp(preferred)) return { baseUrl: preferred, proc: null };
  const port = 5184;
  const baseUrl = `http://127.0.0.1:${port}`;
  const proc = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port)],
    { cwd: ROOT, stdio: 'ignore' },
  );
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (await isUp(baseUrl)) return { baseUrl, proc };
    await sleep(250);
  }
  proc.kill('SIGTERM');
  throw new Error('Не удалось запустить локальный сервер для e2e-теста.');
}

function chromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error('Не найден Chrome. Укажите CHROME_PATH.');
  return found;
}

const consoleProblems = [];

async function openPage(context, baseUrl) {
  const page = await context.newPage();
  page.on('pageerror', (error) => consoleProblems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleProblems.push(`console: ${message.text()}`);
  });
  await page.goto(baseUrl + '/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelectorAll('.react-flow__node').length > 0);
  await page.waitForTimeout(900);
  return page;
}

const flowNode = (page, id) => page.locator(`.react-flow__node[data-id="${id}"]`);

const shot = async (page, name) => {
  // Даём модальным окнам и панелям закончить короткую анимацию появления.
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(SHOTS, name) });
};

const waitNodes = async (page, count) => {
  await page.waitForFunction(
    (expected) => document.querySelectorAll('.react-flow__node').length === expected,
    count,
  );
};

async function selectQuest(page, title) {
  await page.locator('.quest-row').filter({ hasText: title }).click();
  await page.waitForTimeout(650);
}

async function play(page, label) {
  const choice = page.locator('.playtest-choice').filter({ hasText: label });
  assert.equal(await choice.count(), 1, `Ожидался один вариант «${label}»`);
  await choice.click();
  await page.waitForTimeout(120);
}

async function playTitle(page) {
  return (await page.locator('.playtest-title').innerText()).trim();
}

async function sidebarCount(page, label) {
  const text = await page.locator('.sidebar-link').filter({ hasText: label }).innerText();
  const match = text.match(/(\d+)\s*$/);
  assert.ok(match, `Не найдено число в ссылке «${label}»: ${text}`);
  return Number(match[1]);
}

async function testEditorAndHistory(browser, baseUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await openPage(context, baseUrl);
  try {
    assert.equal(await page.locator('.react-flow__node').count(), 10);
    assert.match(await page.locator('.project-name').innerText(), /Этерия — Тени над Конклавом/);
    assert.match(await page.locator('.project-meta').innerText(), /8 глав/);
    assert.match(await page.locator('.project-meta').innerText(), /56 квестов/);
    assert.equal(await page.locator('.chapter-block').count(), 8);
    assert.equal(await page.locator('.quest-row').count(), 5);
    assert.match(await page.locator('.crumbs').innerText(), /Пролог\. Знак в таверне/);
    assert.equal(await page.locator('.inspector h2').innerText(), 'О квесте');
    assert.equal(await page.locator('.check-btn.is-clean').count(), 1);

    // Обе боковые панели сворачиваются; граф занимает всю ширину окна.
    const canvas = page.locator('.canvas-shell');
    const initialCanvasBox = await canvas.boundingBox();
    assert.ok(initialCanvasBox);
    await page.getByRole('button', { name: 'Свернуть левую панель' }).click();
    await page.waitForTimeout(180);
    assert.equal(await page.locator('.sidebar').isVisible(), false);
    const withoutLeftWidth = (await canvas.boundingBox()).width;
    assert.ok(withoutLeftWidth > initialCanvasBox.width + 200, 'Скрытие левой панели должно расширить граф');
    await page.getByRole('button', { name: 'Свернуть правую панель' }).click();
    await page.waitForTimeout(180);
    assert.equal(await page.locator('.inspector').isVisible(), false);
    assert.equal(await page.locator('.topbar').isVisible(), true);
    const fullWidth = (await canvas.boundingBox()).width;
    assert.ok(fullWidth >= 1439, `При скрытых панелях граф должен занимать всю ширину: ${fullWidth}`);
    await page.getByRole('button', { name: 'Показать правую панель' }).click();
    await page.getByRole('button', { name: 'Показать левую панель' }).click();
    await page.waitForTimeout(180);
    assert.equal(await page.locator('.sidebar').isVisible(), true);
    assert.equal(await page.locator('.inspector').isVisible(), true);
    assert.ok(
      Math.abs((await canvas.boundingBox()).width - initialCanvasBox.width) < 2,
      'После возврата панелей ширина графа должна восстановиться',
    );
    await shot(page, 'app-editor.png');

    // Поиск по квестам: находит квест в свёрнутой главе и очищается.
    const search = page.locator('.sidebar-search input');
    await search.fill('кукловод');
    await page.waitForTimeout(150);
    assert.equal(await page.locator('.quest-row').count(), 1);
    assert.match(await page.locator('.quest-row').innerText(), /Кукловод из Солнцеграда/);
    assert.match(await page.locator('.sidebar-section-count').innerText(), /1/);
    await page.locator('.sidebar-search > button').click();
    await page.waitForTimeout(150);
    assert.equal(await page.locator('.quest-row').count(), 5);

    // Проверка структуры — демо-пролог должен быть чистым.
    await page.locator('.check-btn').click();
    await page.locator('.validation-success').waitFor();
    assert.match(await page.locator('.validation-success h3').innerText(), /в порядке/);
    await shot(page, 'app-validation.png');
    await page.locator('.validation-modal .modal-close').click();

    // Редактор сцены и отмена/повтор.
    await flowNode(page, 'ch1-prologue-n1').click();
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.inspector h2').innerText(), 'Солнцеград под чужим знаком');
    await page.locator('#node-title').fill('Солнцеград под чужим знаком — тест');
    await page.waitForTimeout(60);
    assert.equal(
      await page.locator('.react-flow__node[data-id="ch1-prologue-n1"] .qn-title').innerText(),
      'Солнцеград под чужим знаком — тест',
    );
    assert.equal(
      await page.locator('.react-flow__node[data-id="ch1-prologue-n1"] .qn-title').evaluate(
        (element) => getComputedStyle(element).visibility,
      ),
      'visible',
      'Карточка сцены не должна мерцать при редактировании',
    );
    await page.locator('.topbar-actions button[title^="Отменить"]').click();
    await page.waitForTimeout(150);
    assert.equal(await page.locator('#node-title').inputValue(), 'Солнцеград под чужим знаком');
    await page.locator('.topbar-actions button[title^="Повторить"]').click();
    await page.waitForTimeout(150);
    assert.equal(
      await page.locator('#node-title').inputValue(),
      'Солнцеград под чужим знаком — тест',
    );
    await page.locator('.topbar-actions button[title^="Отменить"]').click();
    await page.waitForTimeout(150);
    await shot(page, 'app-node-inspector.png');

    // Выбор и удаление перехода клавишей, затем отмена.
    await page.locator('.edge-pill', { hasText: 'Подойти к стойке Барни' }).click();
    await page.waitForTimeout(180);
    assert.equal(await page.locator('.inspector h2').innerText(), 'Подойти к стойке Барни');
    const pillsBefore = await page.locator('.edge-pill').count();
    await page.keyboard.press('Delete');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.edge-pill', { hasText: 'Подойти к стойке Барни' }).count(), 0);
    await page.locator('.topbar-actions button[title^="Отменить"]').click();
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.edge-pill').count(), pillsBefore);
    assert.equal(await page.locator('.edge-pill', { hasText: 'Подойти к стойке Барни' }).count(), 1);

    // Второй квест: условный переход «Письмо в Главный архив».
    await selectQuest(page, 'Архитектор и Картограф');
    await waitNodes(page, 10);
    assert.match(await page.locator('.crumbs').innerText(), /Архитектор и Картограф/);
    await page.locator('.tool-btn', { hasText: 'Весь граф' }).click();
    await page.waitForTimeout(550);
    await page.locator('.edge-pill', { hasText: 'Отнести письмо Элрика в Главный архив' }).click();
    await page.waitForTimeout(220);
    assert.equal(
      await page.locator('.inspector h2').innerText(),
      'Отнести письмо Элрика в Главный архив',
    );
    const condSection = page.locator('.insp-section').filter({ hasText: 'Условия показа' });
    assert.equal(await condSection.locator('.rule-card').count(), 1);
    await page.locator('.insp-section').filter({ hasText: 'Последствия перехода' }).waitFor();
    await shot(page, 'app-edge-conditions.png');

    // Добавление условия по умолчанию и отмена.
    await condSection.locator('.dashed-add').click();
    await page.waitForTimeout(200);
    assert.equal(await condSection.locator('.rule-card').count(), 2);
    await page.locator('.topbar-actions button[title^="Отменить"]').click();
    await page.waitForTimeout(200);
    assert.equal(await condSection.locator('.rule-card').count(), 1);
  } finally {
    await context.close();
  }
}

async function testPlaytestAndConditions(browser, baseUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await openPage(context, baseUrl);
  try {
    await selectQuest(page, 'Архитектор и Картограф');
    await waitNodes(page, 10);
    await page.locator('.topbar-play').click();
    await page.locator('.playtest-choice').first().waitFor();
    assert.equal(await playTitle(page), 'Квартал ремесленников');

    await play(page, 'Найти дом №14 по меловой метке');
    assert.equal(await playTitle(page), 'Мастер Элрик');
    await play(page, 'Присмотреться к Элрику');
    assert.equal(await playTitle(page), 'Правда в глазах старика');
    await play(page, 'Успех: Элрик даёт письмо');
    assert.equal(await playTitle(page), 'Улица Ткачей, 17');

    const letterVar = page.locator('.playtest-var').filter({ hasText: 'Письмо Элрика' });
    assert.match(await letterVar.innerText(), /да/);
    await play(page, 'Обдумать, как войти');
    assert.equal(await playTitle(page), 'Как войти в дом');

    const choicesWithLetter = await page.locator('.playtest-choice').allInnerTexts();
    assert.equal(choicesWithLetter.length, 5);
    assert.equal(
      choicesWithLetter.some((text) => text.includes('Отнести письмо Элрика в Главный архив')),
      true,
    );
    await shot(page, 'app-playtest.png');

    await play(page, 'Отнести письмо Элрика в Главный архив');
    assert.equal(await playTitle(page), 'Письмо в Главный архив');
    await page.locator('.playtest-ending').waitFor();
    assert.match(await page.locator('.playtest-ending').innerText(), /Финал · тайный/i);
    await shot(page, 'app-playtest-ending.png');

    // Назад сохраняет переменную, «Заново» сбрасывает её.
    await page.locator('.playtest-controls .btn-ghost').filter({ hasText: 'Назад' }).click();
    await page.waitForTimeout(150);
    assert.equal(await playTitle(page), 'Как войти в дом');
    assert.match(await letterVar.innerText(), /да/);
    await page.locator('.playtest-controls .btn-ghost').filter({ hasText: 'Заново' }).click();
    await page.waitForTimeout(150);
    assert.equal(await playTitle(page), 'Квартал ремесленников');
    assert.match(await letterVar.innerText(), /нет/);

    // Без письма условный вариант не появляется.
    await play(page, 'Найти дом №14 по меловой метке');
    await play(page, 'Присмотреться к Элрику');
    await play(page, 'Провал: старик кажется безумцем');
    assert.equal(await playTitle(page), 'Улица Ткачей, 17');
    await play(page, 'Обдумать, как войти');
    assert.equal(await playTitle(page), 'Как войти в дом');
    const choicesWithoutLetter = await page.locator('.playtest-choice').allInnerTexts();
    assert.equal(choicesWithoutLetter.length, 4);
    assert.equal(
      choicesWithoutLetter.some((text) => text.includes('Отнести письмо Элрика в Главный архив')),
      false,
    );
  } finally {
    await context.close();
  }
}

async function testEmptyCampaignRecovery(browser, baseUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await openPage(context, baseUrl);
  try {
    await page.waitForTimeout(700);
    const chapterQuestCounts = await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('keyval-store');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const state = await new Promise((resolve, reject) => {
        const transaction = db.transaction('keyval', 'readonly');
        const request = transaction.objectStore('keyval').get('razvilka-state-v1');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      state.projects = state.projects.map((project) =>
        project.id === 'project-eteriya-teni-nad-konklavom'
          ? {
              ...project,
              variables: [],
              chapters: project.chapters.map((chapter) => ({ ...chapter, quests: [] })),
            }
          : project,
      );
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('keyval', 'readwrite');
        transaction.objectStore('keyval').put(state, 'razvilka-state-v1');
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
      db.close();
      return state.projects
        .find((project) => project.id === 'project-eteriya-teni-nad-konklavom')
        .chapters.map((chapter) => chapter.quests.length);
    });
    assert.deepEqual(chapterQuestCounts, [0, 0, 0, 0, 0, 0, 0, 0]);

    await page.reload({ waitUntil: 'networkidle' });
    await waitNodes(page, 10);
    assert.match(await page.locator('.project-meta').innerText(), /56 квестов/);
    await page.waitForTimeout(500);
    assert.equal(await page.locator('.quest-row').count(), 5);
    assert.equal(await page.locator('.check-btn.is-clean').count(), 1);
  } finally {
    await context.close();
  }
}

async function testWorldAndVariables(browser, baseUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await openPage(context, baseUrl);
  try {
    const worldBefore = await sidebarCount(page, 'Справочник мира');
    assert.ok(worldBefore > 100, 'В полной кампании должен быть большой справочник мира');

    // Справочник мира: поиск, добавление НПС.
    await page.locator('.sidebar-link').filter({ hasText: 'Справочник мира' }).click();
    await page.locator('.catalog-modal').waitFor();
    const catalogItems = page.locator('.catalog-item');
    const catalogBefore = await catalogItems.count();
    await page.locator('.catalog-search input').fill('Барни');
    await page.waitForTimeout(160);
    assert.ok((await catalogItems.count()) > 0);
    assert.ok((await catalogItems.count()) < catalogBefore);
    await page.locator('.catalog-search > button').click();
    await page.waitForTimeout(160);
    assert.equal(await catalogItems.count(), catalogBefore);
    await shot(page, 'app-world.png');

    await page.locator('.catalog-add').click();
    await page.waitForTimeout(150);
    await page.locator('#world-name').fill('Новый свидетель');
    await page.locator('#world-role').fill('Смотритель маяка');
    await page.locator('#world-description').fill('Видел корабль без фонарей.');
    assert.match(await page.locator('.catalog-item.is-active').innerText(), /Новый свидетель/);
    await page.locator('.catalog-modal .modal-footer .btn-primary').click();
    await page.waitForTimeout(150);
    assert.equal(await sidebarCount(page, 'Справочник мира'), worldBefore + 1);

    // Привязываем нового НПС к первой сцене.
    await flowNode(page, 'ch1-prologue-n1').click();
    await page.waitForTimeout(200);
    await page.locator('.select-add').selectOption({ label: 'Новый свидетель' });
    await page.waitForTimeout(180);
    assert.match(await page.locator('.chip-list').innerText(), /Новый свидетель/);

    // Переменная квеста: добавляем, переименовываем, меняем тип и значение.
    await page.locator('.sidebar-link').filter({ hasText: 'Переменные' }).click();
    await page.locator('.variables-modal').waitFor();
    const localSection = page.locator('.variable-section').first();
    assert.equal(await localSection.locator('.variable-card').count(), 0);
    await localSection.locator('.variable-section-head .btn-outline').click();
    await page.waitForTimeout(180);
    assert.equal(await localSection.locator('.variable-card').count(), 1);
    const newCard = localSection.locator('.variable-card').last();
    assert.match(await newCard.locator('.key-input-wrap input').inputValue(), /^flag_\d+$/);
    await newCard.locator('.variable-name').fill('Найден маяк');
    await newCard.locator('select[aria-label="Тип переменной"]').selectOption('number');
    await page.waitForTimeout(120);
    const numericInput = newCard.locator('input[type=number]');
    await numericInput.fill('7');
    await numericInput.blur();
    await page.waitForTimeout(150);
    assert.equal(await numericInput.inputValue(), '7');
    await shot(page, 'app-variables.png');
    await page.locator('.variables-modal .modal-footer .btn-primary').click();
    await page.waitForTimeout(150);
    assert.equal(await sidebarCount(page, 'Переменные'), 1);
  } finally {
    await context.close();
  }
}

async function testExportImport(browser, baseUrl) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await openPage(context, baseUrl);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'razvilka-e2e-'));
  try {
    await page.locator('.export-wrap > button').click();
    let [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('.export-menu .menu-item').nth(0).click(),
    ]);
    const bundlePath = path.join(tmp, 'teni-nad-konklavom.etrquest');
    await download.saveAs(bundlePath);
    assert.match(download.suggestedFilename(), /\.etrquest$/);
    const zip = unzipSync(fs.readFileSync(bundlePath));
    assert.deepEqual(Object.keys(zip).sort(), ['README.txt', 'manifest.json', 'project.json']);
    const manifest = JSON.parse(strFromU8(zip['manifest.json']));
    const exported = JSON.parse(strFromU8(zip['project.json']));
    assert.equal(manifest.format, 'etrquest');
    assert.equal(manifest.formatVersion, 1);
    assert.equal(manifest.title, 'Этерия — Тени над Конклавом');
    assert.equal(exported.chapters.length, 8);
    assert.equal(exported.chapters.flatMap((chapter) => chapter.quests).length, 56);
    assert.equal(exported.chapters[0].quests[0].nodes.length, 10);
    assert.equal(exported.chapters[0].quests[0].edges.length, 16);
    assert.ok(exported.world.length > 100);

    await page.locator('.export-wrap > button').click();
    [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('.export-menu .menu-item').nth(1).click(),
    ]);
    assert.match(download.suggestedFilename(), /\.json$/);
    const jsonPath = path.join(tmp, 'teni-nad-konklavom.json');
    await download.saveAs(jsonPath);
    const jsonProject = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    assert.deepEqual(jsonProject.chapters[0].quests[0].edges, exported.chapters[0].quests[0].edges);

    // Импорт .etrquest создаёт новую копию и открывает её.
    await page.locator('input[type=file]').setInputFiles(bundlePath);
    await page.waitForFunction(() =>
      document.querySelector('.project-name')?.textContent?.includes('(импорт)'),
    );
    assert.match(await page.locator('.toast').innerText(), /Импортирован проект/);
    assert.match(await page.locator('.project-name').innerText(), /\(импорт\)/);
    await waitNodes(page, 10);
    assert.equal(await page.locator('.check-btn.is-clean').count(), 1);
    await page.locator('.project-switch').click();
    await page.locator('.projects-modal').waitFor();
    assert.equal(await page.locator('.project-card').count(), 2);
    await page.locator('.projects-modal .modal-close').click();

    // Импорт JSON-копии создаёт ещё одну копию с уникальным именем.
    await page.locator('input[type=file]').setInputFiles(jsonPath);
    await page.waitForFunction(() =>
      document.querySelector('.project-name')?.textContent?.includes('(импорт 2)'),
    );
    await waitNodes(page, 10);

    // Повреждённый файл: понятная ошибка без падения.
    await page.locator('input[type=file]').setInputFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"hello":true}'),
    });
    await page.locator('.modal h2').filter({ hasText: 'Не удалось импортировать файл' }).waitFor();
    assert.match(await page.locator('.import-error-box').innerText(), /chapters/);
    await shot(page, 'app-import-error.png');
    await page.locator('.modal-close').click();
  } finally {
    await context.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function testProjectsAndChapters(browser, baseUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await openPage(context, baseUrl);
  try {
    await page.locator('.project-switch').click();
    await page.locator('.projects-modal').waitFor();
    await shot(page, 'app-projects.png');
    await page.locator('.projects-toolbar .btn-primary').click();
    await page.locator('#new-project-name').fill('Тестовая хроника');
    await page.locator('#new-project-chapter').fill('Пролог');
    await page.getByRole('button', { name: 'Создать проект' }).click();
    await page.locator('.toast').filter({ hasText: 'Проект создан' }).waitFor();
    assert.equal(await page.locator('.project-name').innerText(), 'Тестовая хроника');
    await waitNodes(page, 2);
    assert.equal(await page.locator('.check-btn.is-clean').count(), 1);

    // Новая глава без квестов.
    await page.locator('.add-chapter-btn').click();
    await page.locator('#chapter-title').fill('Глава 2. Пепел');
    await page.locator('#chapter-summary').fill('Вторая часть истории.');
    await page.getByRole('button', { name: 'Создать главу' }).click();
    await page.locator('.empty-editor').waitFor();
    assert.match(await page.locator('.empty-editor h2').innerText(), /нечего проходить/);

    // Создание квеста из пустой главы.
    await page.locator('.empty-editor .btn-primary').click();
    await page.locator('#new-quest-title').fill('Новый путь');
    await page.getByRole('button', { name: 'Создать квест' }).click();
    await waitNodes(page, 2);
    assert.equal(await page.locator('.inspector h2').innerText(), 'О квесте');
    assert.match(await page.locator('.crumbs').innerText(), /Новый путь/);
    assert.equal(await page.locator('.check-btn.is-clean').count(), 1);

    // Возврат к исходной кампании.
    await page.locator('.project-switch').click();
    await page.locator('.projects-modal').waitFor();
    assert.equal(await page.locator('.project-card').count(), 2);
    await page
      .locator('.project-card-main')
      .filter({ hasText: 'Этерия — Тени над Конклавом' })
      .click();
    await waitNodes(page, 10);
    assert.equal(await page.locator('.project-name').innerText(), 'Этерия — Тени над Конклавом');
    assert.match(await page.locator('.project-meta').innerText(), /56 квестов/);

    // Удаление второго проекта из списка.
    await page.locator('.project-switch').click();
    await page.locator('.projects-modal').waitFor();
    page.once('dialog', (dialog) => dialog.accept());
    await page
      .locator('.project-card')
      .filter({ hasText: 'Тестовая хроника' })
      .locator('.project-card-delete')
      .click();
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.project-card').count(), 1);
    await page.locator('.projects-modal .modal-close').click();
  } finally {
    await context.close();
  }
}

async function testCanvasInteractions(browser, baseUrl) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await openPage(context, baseUrl);
  try {
    assert.equal(await page.locator('.edge-pill').count(), 16);

    // Соединяем две сцены перетаскиванием от source-хэндла к target-хэндлу.
    const source = flowNode(page, 'ch1-prologue-n1').locator('.react-flow__handle.source');
    const target = flowNode(page, 'ch1-prologue-n2').locator('.react-flow__handle.target');
    const sourceBox = await source.boundingBox();
    const targetBox = await target.boundingBox();
    assert.ok(sourceBox && targetBox);
    await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(sourceBox.x + 45, sourceBox.y + 25, { steps: 5 });
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
      steps: 18,
    });
    await page.mouse.up();
    await page.waitForTimeout(350);
    assert.equal(await page.locator('.inspector h2').innerText(), 'Новый переход');
    assert.equal(await page.locator('.edge-pill', { hasText: 'Новый переход' }).count(), 1);
    assert.equal(await page.locator('.edge-pill').count(), 17);
    await page.locator('.topbar-actions button[title^="Отменить"]').click();
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.edge-pill').count(), 16);

    // Перетаскиваем стартовую сцену и проверяем сохранение после перезагрузки.
    const startNode = flowNode(page, 'ch1-prologue-n1');
    const before = await startNode.boundingBox();
    assert.ok(before);
    await page.mouse.move(before.x + 70, before.y + 28);
    await page.mouse.down();
    await page.mouse.move(before.x + 160, before.y + 108, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    const styleAfterDrag = await startNode.getAttribute('style');
    const translateOf = (style) => {
      const match = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(style || '');
      return match ? [Number(match[1]), Number(match[2])] : null;
    };
    const moved = translateOf(styleAfterDrag);
    assert.ok(moved && (moved[0] !== 24 || moved[1] !== 24), 'Позиция сцены должна измениться');
    await page.waitForTimeout(750);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelectorAll('.react-flow__node').length === 10);
    await page.waitForTimeout(700);
    const styleAfterReload = await flowNode(page, 'ch1-prologue-n1').getAttribute('style');
    assert.deepEqual(translateOf(styleAfterReload), moved, 'Позиция сцены должна сохраниться');

    // Добавление сцены из палитры; новая сцена фокусируется и открывается в инспекторе.
    await page.locator('.tool-add').click();
    await page.locator('.palette-item').filter({ hasText: /^Сцена/ }).click();
    await page.waitForTimeout(700);
    assert.equal(await page.locator('.react-flow__node').count(), 11);
    assert.equal(await page.locator('.inspector h2').innerText(), 'Новая сцена');
    const selected = page.locator('.react-flow__node.selected');
    assert.equal(await selected.count(), 1);
    const canvasBox = await page.locator('.canvas-shell').boundingBox();
    const selectedBox = await selected.boundingBox();
    assert.ok(canvasBox && selectedBox);
    assert.ok(
      selectedBox.x >= canvasBox.x && selectedBox.x + selectedBox.width <= canvasBox.x + canvasBox.width,
    );
    assert.ok(
      selectedBox.y >= canvasBox.y &&
        selectedBox.y + selectedBox.height <= canvasBox.y + canvasBox.height,
    );
  } finally {
    await context.close();
  }
}

const server = await ensureServer();
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    executablePath: chromeExecutable(),
  });
  console.log('e2e: редактор, поиск и история…');
  await testEditorAndHistory(browser, server.baseUrl);
  console.log('e2e: прохождение и условные ветки…');
  await testPlaytestAndConditions(browser, server.baseUrl);
  console.log('e2e: восстановление пустой кампании…');
  await testEmptyCampaignRecovery(browser, server.baseUrl);
  console.log('e2e: справочник мира и переменные…');
  await testWorldAndVariables(browser, server.baseUrl);
  console.log('e2e: экспорт, импорт и ошибки…');
  await testExportImport(browser, server.baseUrl);
  console.log('e2e: проекты, главы и квесты…');
  await testProjectsAndChapters(browser, server.baseUrl);
  console.log('e2e: перетаскивание сцен и соединений…');
  await testCanvasInteractions(browser, server.baseUrl);

  assert.deepEqual(consoleProblems, [], 'В консоли браузера не должно быть ошибок');
  console.log(`\n✓ e2e пройден: 7 сценариев, ошибок в консоли нет.`);
  console.log(`  Приложение: ${server.baseUrl}/`);
} finally {
  if (browser) await browser.close();
  if (server.proc) server.proc.kill('SIGTERM');
}

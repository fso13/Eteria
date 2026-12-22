import type {
  Chapter,
  EdgeCondition,
  EdgeEffect as Effect,
  Project,
  Quest,
  QuestEdge,
  QuestNode,
  VariableDef,
  WorldEntity,
} from '../types';
import { layoutNodes } from './layout';

const empty = {
  position: { x: 0, y: 0 },
  npcIds: [] as string[],
  notes: '',
};

function condition(
  id: string,
  variableId: string,
  value: boolean | number | string,
  operator: EdgeCondition['operator'] = 'eq',
): EdgeCondition {
  return { id, subject: 'variable', variableId, operator, value };
}

function setVar(id: string, variableId: string, value: boolean | number | string): Effect {
  return { id, type: 'setVariable', variableId, value };
}

function addVar(id: string, variableId: string, amount: number): Effect {
  return { id, type: 'addVariable', variableId, amount };
}

function giveItem(id: string, itemId: string): Effect {
  return { id, type: 'giveItem', itemId };
}

function edge(
  id: string,
  source: string,
  target: string,
  label: string,
  patch: Partial<QuestEdge> = {},
): QuestEdge {
  return {
    id,
    source,
    target,
    label,
    conditions: [],
    conditionMode: 'all',
    effects: [],
    ...patch,
  };
}

const world: WorldEntity[] = [
  {
    id: 'npc-lisel',
    kind: 'npc',
    name: 'Лисель',
    role: 'Младший библиотекарь',
    description:
      'Напуган и знает больше, чем говорит. Боится гнева наставников, но любит книги, которые охраняет.',
  },
  {
    id: 'npc-marcus',
    kind: 'npc',
    name: 'Капитан Маркус',
    role: 'Капитан городской стражи',
    description:
      'Не любит культы, но уважает доказательства. Может привести стражу, если увидит весомую улику.',
  },
  {
    id: 'npc-walter',
    kind: 'npc',
    name: 'Жрец-архивариус Вальтер',
    role: 'Служитель Шёпота',
    description:
      'Жрец-архивариус культа. Собирает древние тексты, чтобы открыть врата Вечному Шёпоту.',
  },
  {
    id: 'npc-malcolm',
    kind: 'npc',
    name: 'Алхимик Малкольм',
    role: 'Алхимик культа',
    description:
      'Ставит опыты над похищенными, отбирая тех, кто слышит шёпот. Готов пожертвовать кем угодно ради «великого отбора».',
  },
  {
    id: 'npc-renar',
    kind: 'npc',
    name: 'Ренар',
    role: 'Писарь культа',
    description:
      'Разочаровался в хозяевах и написал письмо с признанием. Боится расправы и не знает, кому верить.',
  },
  {
    id: 'loc-library',
    kind: 'location',
    name: 'Библиотека Солнцеграда',
    role: 'Закрытый отдел',
    description:
      'Старое книгохранилище в Университетском квартале. Запретные тексты держат под замком, но этой ночью замок не помог.',
  },
  {
    id: 'loc-quarter',
    kind: 'location',
    name: 'Университетский квартал',
    role: 'Солнцеград',
    description: 'Квартал книжников, переписчиков и ночных прохожих, которые не любят лишних вопросов.',
  },
  {
    id: 'loc-crypt',
    kind: 'location',
    name: 'Заброшенный склеп',
    role: 'Старое кладбище',
    description: 'Подземелье на старом кладбище. Из-под запертой двери пробивается холодный синий свет.',
  },
  {
    id: 'loc-stone-bottom',
    kind: 'location',
    name: 'Каменное дно',
    role: 'Бедный квартал',
    description: 'Тесные переулки и дешёвые комнаты. Здесь быстро замечают чужаков и ещё быстрее — тихих людей в плащах.',
  },
  {
    id: 'loc-tunnels',
    kind: 'location',
    name: 'Старые туннели',
    role: 'Под Каменным дном',
    description: 'Заброшенная канализация. В темноте слышны капли, шорох и чьё-то тяжёлое дыхание.',
  },
  {
    id: 'loc-lab',
    kind: 'location',
    name: 'Подпольная лаборатория',
    role: 'Секретное убежище культа',
    description: 'Скрытая лаборатория за ржавой решёткой. В колбах мерцает синева, а пленники видят один и тот же сон.',
  },
  {
    id: 'item-amulet',
    kind: 'item',
    name: 'Амулет со спиралью',
    role: 'Улика',
    description: 'Серебряный знак Сынов Безмолвного Шёпота. Достаточно весомая улика, чтобы капитан Маркус поверил.',
  },
  {
    id: 'item-ring',
    kind: 'item',
    name: 'Кольцо Ментальной Защиты',
    role: 'Награда',
    description: 'Даёт преимущество на спасброски против очарования и испуга. Найдено в ритуальном зале.',
  },
  {
    id: 'item-mind',
    kind: 'item',
    name: 'Амулет Здравомыслия',
    role: 'Награда',
    description: 'Сопротивление психическому урону. Снят с алхимического стола Малкольма.',
  },
  {
    id: 'faction-cult',
    kind: 'faction',
    name: 'Сыны Безмолвного Шёпота',
    role: 'Тайный культ',
    description:
      'Ищет запретные знания и «слышащих» людей. Действует через шпионов, архивы и подпольные лаборатории.',
  },
  {
    id: 'faction-guard',
    kind: 'faction',
    name: 'Стража Солнцеграда',
    role: 'Городская стража',
    description: 'Охраняет порядок в столице. Поможет только при наличии доказательств или приказа.',
  },
];

const variables: VariableDef[] = [
  {
    id: 'v-found-amulet',
    name: 'Амулет найден',
    key: 'found_amulet',
    type: 'boolean',
    initial: false,
    scope: 'global',
  },
  {
    id: 'q1-v-guard-ready',
    name: 'Стража готова помочь',
    key: 'guard_ready',
    type: 'boolean',
    initial: false,
    scope: 'quest',
    questId: 'quest-whisper-archives',
  },
  {
    id: 'q1-v-knows-ritual',
    name: 'Известны слова ритуала',
    key: 'knows_ritual',
    type: 'boolean',
    initial: false,
    scope: 'quest',
    questId: 'quest-whisper-archives',
  },
  {
    id: 'q1-v-ritual-stopped',
    name: 'Ритуал остановлен',
    key: 'ritual_stopped',
    type: 'boolean',
    initial: false,
    scope: 'quest',
    questId: 'quest-whisper-archives',
  },
  {
    id: 'q1-v-cult-escaped',
    name: 'Культ успел завершить ритуал',
    key: 'cult_escaped',
    type: 'boolean',
    initial: false,
    scope: 'quest',
    questId: 'quest-whisper-archives',
  },
  {
    id: 'q1-v-lisel-trust',
    name: 'Доверие Лиселя',
    key: 'lisel_trust',
    type: 'number',
    initial: 0,
    scope: 'quest',
    questId: 'quest-whisper-archives',
  },
  {
    id: 'q2-v-tunnel-hint',
    name: 'Известен тайный ход',
    key: 'tunnel_hint',
    type: 'boolean',
    initial: false,
    scope: 'quest',
    questId: 'quest-missing-people',
  },
  {
    id: 'q2-v-malcolm-escaped',
    name: 'Малкольм сбежал',
    key: 'malcolm_escaped',
    type: 'boolean',
    initial: false,
    scope: 'quest',
    questId: 'quest-missing-people',
  },
];

function buildQuestArchives(): Quest {
  const nodes: QuestNode[] = [
    {
      ...empty,
      id: 'q1-n1',
      type: 'scene',
      title: 'Пропажа в библиотеке',
      text: 'Ночью из закрытого отдела библиотеки Солнцеграда исчезли три тракта по древней космологии. Библиотекарь Лисель встречает вас у разбитого стеллажа — он напуган сильнее, чем положено.',
      npcIds: ['npc-lisel'],
      locationId: 'loc-library',
    },
    {
      ...empty,
      id: 'q1-n2',
      type: 'check',
      title: 'Следы на полу',
      text: 'Осколки стекла, воск и свежий след сапога. Если не торопиться, можно заметить то, что не бросилось в глаза страже.',
      locationId: 'loc-library',
      check: { skill: 'Внимание', difficulty: 12 },
    },
    {
      ...empty,
      id: 'q1-n3',
      type: 'dialogue',
      title: 'Разговор с Лиселем',
      text: 'Лисель то и дело поглядывает на дверь закрытого архива. Он знает больше, чем говорит.',
      npcIds: ['npc-lisel'],
      locationId: 'loc-library',
      dialogue: [
        {
          id: 'q1-d1',
          speakerId: 'npc-lisel',
          text: 'Я... я не видел лиц. Только спираль на плаще.',
        },
        {
          id: 'q1-d2',
          text: 'Если поможешь нам, мы вернём книги и не впутаем твоё имя.',
        },
      ],
    },
    {
      ...empty,
      id: 'q1-n4',
      type: 'event',
      title: 'Амулет со спиралью',
      text: 'Под стеллажом — серебряный амулет со спиралью. Такой знак не носят служители Этериуса.',
      locationId: 'loc-library',
    },
    {
      ...empty,
      id: 'q1-n5',
      type: 'scene',
      title: 'След на мостовой',
      text: 'След сапог выводит на Университетский квартал. Здесь следы теряются среди ночных прохожих.',
      locationId: 'loc-quarter',
    },
    {
      ...empty,
      id: 'q1-n6',
      type: 'event',
      title: 'Запретный каталог',
      text: 'Лисель открывает каталог переписчиков. Один из заказов сделан накануне кражи и оплачен печатью архивариуса Вальтера.',
      npcIds: ['npc-lisel'],
      locationId: 'loc-library',
    },
    {
      ...empty,
      id: 'q1-n7',
      type: 'check',
      title: 'Ночная слежка',
      text: 'Вы идёте по следу через спящий квартал. Впереди мелькает фигура в сером плаще.',
      locationId: 'loc-quarter',
      check: { skill: 'Следование', difficulty: 13 },
    },
    {
      ...empty,
      id: 'q1-n8',
      type: 'choice',
      title: 'У входа в склеп',
      text: 'Заброшенный склеп на старом кладбище. Из-под двери пробивается холодный синий свет. До рассвета меньше часа.',
      locationId: 'loc-crypt',
    },
    {
      ...empty,
      id: 'q1-n9',
      type: 'event',
      title: 'Стража у ворот',
      text: 'Капитан Маркус не любит культы, но уважает доказательства. Увидев амулет, он берёт пятерых стражников.',
      npcIds: ['npc-marcus'],
      locationId: 'loc-crypt',
    },
    {
      ...empty,
      id: 'q1-n10',
      type: 'scene',
      title: 'Тихий спуск',
      text: 'Вы спускаетесь по узкой лестнице. Внизу слышен монотонный речитатив.',
      locationId: 'loc-crypt',
    },
    {
      ...empty,
      id: 'q1-n11',
      type: 'dialogue',
      title: 'Жрец-архивариус Вальтер',
      text: 'Ритуальный зал тонет в синем свете. Над раскрытыми книгами стоит жрец-архивариус Вальтер.',
      npcIds: ['npc-walter'],
      locationId: 'loc-crypt',
      dialogue: [
        {
          id: 'q1-d3',
          speakerId: 'npc-walter',
          text: 'Невежественные черви! Вы цепляетесь за жалкие свечные знания, пока мы постигаем истинную тьму между звёзд!',
        },
        {
          id: 'q1-d4',
          speakerId: 'npc-walter',
          text: 'Эти тексты откроют врата для Вечного Шёпота! Вы опоздали.',
        },
        { id: 'q1-d5', text: 'Ритуал нужно остановить. Сейчас.' },
      ],
    },
    {
      ...empty,
      id: 'q1-n12',
      type: 'ending',
      title: 'Книги возвращены',
      text: 'Ритуал прерван до последнего слова. Похищенные трактаты возвращаются в библиотеку, а на пальце героя тускло блестит кольцо из архивного хранилища.',
      locationId: 'loc-library',
      npcIds: ['npc-lisel'],
      endingTone: 'good',
    },
    {
      ...empty,
      id: 'q1-n13',
      type: 'ending',
      title: 'Шёпот стал громче',
      text: 'Вы отступаете. За спиной ритуал завершается глухим гулом. К утру в библиотеке не остаётся ни одной подлинной страницы — только шёпот, который теперь звучит громче.',
      locationId: 'loc-crypt',
      endingTone: 'bad',
    },
    {
      ...empty,
      id: 'q1-n14',
      type: 'ending',
      title: 'Печать молчит',
      text: 'Слова из каталога ложатся точно в ритм ритуала. Круг распадается, и Вальтер впервые замолкает. Вы уносите книги — и понимаете, что теперь знаете слишком много.',
      locationId: 'loc-crypt',
      endingTone: 'secret',
    },
    {
      ...empty,
      id: 'q1-n15',
      type: 'scene',
      title: 'Сбитый след',
      text: 'Фигура в плаще растворяется в переулках. Вы теряете час, прежде чем выходите на старую кладбищенскую дорогу.',
      locationId: 'loc-quarter',
    },
    {
      ...empty,
      id: 'q1-n16',
      type: 'check',
      title: 'Схватка в ритуальном зале',
      text: 'Вальтер гораздо сильнее, чем кажется. Схватка решится за несколько секунд.',
      npcIds: ['npc-walter'],
      locationId: 'loc-crypt',
      check: { skill: 'Атлетика', difficulty: 14 },
    },
  ];

  const edges: QuestEdge[] = [
    edge('q1-e1', 'q1-n1', 'q1-n2', 'Осмотреть место кражи'),
    edge('q1-e2', 'q1-n1', 'q1-n3', 'Расспросить Лиселя'),
    edge('q1-e3', 'q1-n2', 'q1-n4', 'Успех · найти амулет', {
      effects: [
        setVar('fx-q1-e3-1', 'v-found-amulet', true),
        giveItem('fx-q1-e3-2', 'item-amulet'),
      ],
    }),
    edge('q1-e4', 'q1-n2', 'q1-n5', 'Провал · упустить улику'),
    edge('q1-e5', 'q1-n3', 'q1-n6', 'Пообещать защитить Лиселя', {
      effects: [
        addVar('fx-q1-e5-1', 'q1-v-lisel-trust', 1),
        setVar('fx-q1-e5-2', 'q1-v-knows-ritual', true),
      ],
    }),
    edge('q1-e6', 'q1-n3', 'q1-n5', 'Пригрозить и выйти на улицу', {
      effects: [addVar('fx-q1-e6-1', 'q1-v-lisel-trust', -1)],
    }),
    edge('q1-e7', 'q1-n4', 'q1-n7', 'Выследить похитителей'),
    edge('q1-e8', 'q1-n5', 'q1-n7', 'Пойти по следу'),
    edge('q1-e9', 'q1-n6', 'q1-n7', 'Проследить за переписчиком'),
    edge('q1-e10', 'q1-n7', 'q1-n8', 'Успех · добраться до склепа'),
    edge('q1-e11', 'q1-n7', 'q1-n15', 'Провал · сбиться со следа'),
    edge('q1-e12', 'q1-n15', 'q1-n8', 'Выйти к старому кладбищу'),
    edge('q1-e13', 'q1-n8', 'q1-n9', 'Показать амулет капитану', {
      conditions: [condition('cnd-q1-e13', 'v-found-amulet', true)],
      effects: [setVar('fx-q1-e13-1', 'q1-v-guard-ready', true)],
    }),
    edge('q1-e14', 'q1-n8', 'q1-n10', 'Войти без подкрепления'),
    edge('q1-e15', 'q1-n9', 'q1-n11', 'Войти в склеп со стражей'),
    edge('q1-e16', 'q1-n10', 'q1-n11', 'Пробраться в ритуальный зал'),
    edge('q1-e17', 'q1-n11', 'q1-n12', 'Подать знак страже', {
      conditions: [condition('cnd-q1-e17', 'q1-v-guard-ready', true)],
      effects: [
        setVar('fx-q1-e17-1', 'q1-v-ritual-stopped', true),
        giveItem('fx-q1-e17-2', 'item-ring'),
      ],
    }),
    edge('q1-e18', 'q1-n11', 'q1-n16', 'Броситься на жреца'),
    edge('q1-e19', 'q1-n16', 'q1-n12', 'Успех · одолеть Вальтера', {
      effects: [
        setVar('fx-q1-e19-1', 'q1-v-ritual-stopped', true),
        giveItem('fx-q1-e19-2', 'item-ring'),
      ],
    }),
    edge('q1-e20', 'q1-n16', 'q1-n13', 'Провал · ритуал завершён', {
      effects: [setVar('fx-q1-e20-1', 'q1-v-cult-escaped', true)],
    }),
    edge('q1-e21', 'q1-n11', 'q1-n13', 'Принять предложение Вальтера', {
      effects: [setVar('fx-q1-e21-1', 'q1-v-cult-escaped', true)],
    }),
    edge('q1-e22', 'q1-n11', 'q1-n14', 'Произнести слова из каталога', {
      conditions: [
        condition('cnd-q1-e22-1', 'q1-v-knows-ritual', true),
        condition('cnd-q1-e22-2', 'q1-v-lisel-trust', 1, 'gte'),
      ],
      effects: [
        setVar('fx-q1-e22-1', 'q1-v-ritual-stopped', true),
        giveItem('fx-q1-e22-2', 'item-ring'),
      ],
    }),
  ];

  return {
    id: 'quest-whisper-archives',
    title: 'Шёпот в архивах',
    summary:
      'Из закрытого отдела библиотеки пропали трактаты по древней космологии. След ведёт к культу Сынов Безмолвного Шёпота и заброшенному склепу.',
    status: 'ready',
    startNodeId: 'q1-n1',
    nodes: layoutNodes(nodes, edges),
    edges,
  };
}

function buildQuestMissing(): Quest {
  const nodes: QuestNode[] = [
    {
      ...empty,
      id: 'q2-n1',
      type: 'scene',
      title: 'Тихие люди в плащах',
      text: 'В бедном квартале «Каменное дно» пропали трое. Соседи говорят о тихих людях в плащах, которые расспрашивали о снах пропавших.',
      locationId: 'loc-stone-bottom',
    },
    {
      ...empty,
      id: 'q2-n2',
      type: 'check',
      title: 'Свидетели из Каменного дна',
      text: 'Местные не доверяют чужакам. Но у кого-то из них наверняка есть нужные слова — или достаточно страха, чтобы говорить.',
      locationId: 'loc-stone-bottom',
      check: { skill: 'Убеждение', difficulty: 12 },
    },
    {
      ...empty,
      id: 'q2-n3',
      type: 'scene',
      title: 'Тайный ход',
      text: 'Один из жителей показывает решётку в стене канала. За ней начинается спуск в старые туннели.',
      locationId: 'loc-tunnels',
    },
    {
      ...empty,
      id: 'q2-n4',
      type: 'scene',
      title: 'Старые туннели',
      text: 'Вы спускаетесь под Каменное дно. В темноте слышны капли и чьё-то тяжёлое дыхание.',
      locationId: 'loc-tunnels',
    },
    {
      ...empty,
      id: 'q2-n5',
      type: 'dialogue',
      title: 'Лаборатория у канала',
      text: 'За ржавой решёткой мерцает синий свет. У стола хлопочет алхимик, а за перегородкой видны клетки с пленниками.',
      npcIds: ['npc-malcolm'],
      locationId: 'loc-lab',
      dialogue: [
        {
          id: 'q2-d1',
          speakerId: 'npc-malcolm',
          text: 'Не мешайте великому отбору! Мы отделяем зёрна от плевел!',
        },
        {
          id: 'q2-d2',
          speakerId: 'npc-malcolm',
          text: 'Те, кто выживет в соприкосновении с Истиной, обретут великую силу. Остальные... станут топливом!',
        },
        { id: 'q2-d3', text: 'Где похищенные? Отпусти их — и я, возможно, оставлю тебя в живых.' },
      ],
    },
    {
      ...empty,
      id: 'q2-n6',
      type: 'check',
      title: 'Схватка с алхимиком',
      text: 'Малкольм хватает со стола дымовую бомбу. Счёт идёт на секунды.',
      npcIds: ['npc-malcolm'],
      locationId: 'loc-lab',
      check: { skill: 'Атлетика', difficulty: 13 },
    },
    {
      ...empty,
      id: 'q2-n7',
      type: 'ending',
      title: 'Выжившие',
      text: 'Малкольм обезврежен, пленники живы. Спасённые рассказывают о других убежищах культа — теперь у вас есть свидетели.',
      locationId: 'loc-lab',
      endingTone: 'good',
    },
    {
      ...empty,
      id: 'q2-n8',
      type: 'ending',
      title: 'Опыты продолжаются',
      text: 'Малкольм скрывается в дымовой завесе вместе с записями. Через несколько дней слухи о «тихих людях» появляются в другом квартале.',
      locationId: 'loc-lab',
      endingTone: 'bad',
    },
  ];

  const edges: QuestEdge[] = [
    edge('q2-e1', 'q2-n1', 'q2-n2', 'Опросить жителей'),
    edge('q2-e2', 'q2-n1', 'q2-n4', 'Спуститься в туннели'),
    edge('q2-e3', 'q2-n2', 'q2-n3', 'Успех · найти тайный ход', {
      effects: [setVar('fx-q2-e3-1', 'q2-v-tunnel-hint', true)],
    }),
    edge('q2-e4', 'q2-n2', 'q2-n4', 'Провал · идти по следу'),
    edge('q2-e5', 'q2-n3', 'q2-n5', 'Войти в лабораторию'),
    edge('q2-e6', 'q2-n4', 'q2-n5', 'Найти лабораторию'),
    edge('q2-e7', 'q2-n5', 'q2-n6', 'Броситься на Малкольма'),
    edge('q2-e8', 'q2-n6', 'q2-n7', 'Успех · обезвредить алхимика', {
      effects: [giveItem('fx-q2-e8-1', 'item-mind')],
    }),
    edge('q2-e9', 'q2-n6', 'q2-n8', 'Провал · алхимик сбежал', {
      effects: [setVar('fx-q2-e9-1', 'q2-v-malcolm-escaped', true)],
    }),
  ];

  return {
    id: 'quest-missing-people',
    title: 'Пропавшие без вести',
    summary:
      'В Каменном дне исчезли люди. Следы ведут в старые туннели, где культ ищет тех, кто слышит шёпот.',
    status: 'draft',
    startNodeId: 'q2-n1',
    nodes: layoutNodes(nodes, edges),
    edges,
  };
}

function buildQuestDoubt(): Quest {
  const nodes: QuestNode[] = [
    {
      ...empty,
      id: 'q3-n1',
      type: 'scene',
      title: 'Письмо без адресата',
      text: 'На теле убитого культиста найдено неотправленное письмо. Его автор умоляет о прощении и признаётся, что больше не может служить Шёпоту.',
      locationId: 'loc-quarter',
    },
    {
      ...empty,
      id: 'q3-n2',
      type: 'check',
      title: 'Следы переписчика',
      text: 'Почерк письма совпадает с пометками в архивных списках. Автор не скрывался особенно тщательно — или хотел, чтобы его нашли.',
      locationId: 'loc-quarter',
      check: { skill: 'Расследование', difficulty: 12 },
    },
    {
      ...empty,
      id: 'q3-n3',
      type: 'dialogue',
      title: 'Ночная встреча',
      text: 'В условленном месте вас ждёт человек в поношенном плаще. Он вздрагивает от каждого шороха.',
      npcIds: ['npc-renar'],
      locationId: 'loc-quarter',
      dialogue: [
        {
          id: 'q3-d1',
          speakerId: 'npc-renar',
          text: 'Вы из стражи? Я знал, что письмо найдёт меня. Я не хочу больше быть их рукой.',
        },
        {
          id: 'q3-d2',
          text: 'Сначала расскажи всё, что знаешь о планах культа. Потом решим, что с тобой делать.',
        },
      ],
    },
    {
      ...empty,
      id: 'q3-n4',
      type: 'ending',
      title: 'Письмо остаётся тайной',
      text: 'Письмо оседает в столе капитана, а через неделю о нём уже никто не помнит. Культ заметает следы.',
      locationId: 'loc-quarter',
      endingTone: 'neutral',
    },
    {
      ...empty,
      id: 'q3-n5',
      type: 'ending',
      title: 'Свидетель на свободе',
      text: 'Ренар исчезает в ночи — но оставляет список имён и явок. Теперь у вас есть союзник, который слишком хорошо знает врага.',
      locationId: 'loc-quarter',
      endingTone: 'good',
    },
    {
      ...empty,
      id: 'q3-n6',
      type: 'ending',
      title: 'Слово против культа',
      text: 'Ренар передан страже. Его показания стоят многих, но сам он уже не верит, что доживёт до суда.',
      locationId: 'loc-quarter',
      endingTone: 'neutral',
    },
  ];

  const edges: QuestEdge[] = [
    edge('q3-e1', 'q3-n1', 'q3-n2', 'Разыскать автора письма'),
    edge('q3-e2', 'q3-n1', 'q3-n4', 'Передать письмо капитану'),
    edge('q3-e3', 'q3-n2', 'q3-n3', 'Успех · выйти на Ренара'),
    edge('q3-e4', 'q3-n2', 'q3-n4', 'Провал · след остыл'),
    edge('q3-e5', 'q3-n3', 'q3-n5', 'Отпустить Ренара'),
    edge('q3-e6', 'q3-n3', 'q3-n6', 'Передать Ренара страже'),
  ];

  return {
    id: 'quest-doubts-in-ranks',
    title: 'Сомнения в рядах',
    summary:
      'На теле культиста найдено письмо с раскаянием. Стоит ли искать его автора — и можно ли ему верить?',
    status: 'draft',
    startNodeId: 'q3-n1',
    nodes: layoutNodes(nodes, edges),
    edges,
  };
}

export function makeDemoProject(): Project {
  const now = new Date().toISOString();
  const chapter: Chapter = {
    id: 'chapter-whisper-in-stone',
    title: 'Глава 1. Шёпот в камне',
    summary:
      'Культ Сынов Безмолвного Шёпота охотится за запретными знаниями в Солнцеграде. Город ещё не знает, что шёпот уже звучит в его стенах.',
    quests: [buildQuestArchives(), buildQuestMissing(), buildQuestDoubt()],
  };
  return {
    id: 'project-eteriya-whisper',
    name: 'Этерия — Шёпот в камне',
    description:
      'Глава 1. Приключения в Солнцеграде: культ, запретные архивы и следы, ведущие в старые склепы.',
    chapters: [chapter],
    world,
    variables,
    createdAt: now,
    updatedAt: now,
  };
}

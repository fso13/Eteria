import type {
  Chapter,
  Project,
  Quest,
  QuestEdge,
  WorldEntity,
  WorldEntityKind,
  VariableDef,
} from '../types';

export function replaceChapter(
  project: Project,
  chapterId: string,
  updater: (chapter: Chapter) => Chapter,
): Project {
  let changed = false;
  const chapters = project.chapters.map((chapter) => {
    if (chapter.id !== chapterId) return chapter;
    const next = updater(chapter);
    if (next !== chapter) changed = true;
    return next;
  });
  return changed ? { ...project, chapters } : project;
}

export function replaceQuest(
  project: Project,
  questId: string,
  updater: (quest: Quest) => Quest,
): Project {
  let changed = false;
  const chapters = project.chapters.map((chapter) => {
    let chapterChanged = false;
    const quests = chapter.quests.map((quest) => {
      if (quest.id !== questId) return quest;
      const next = updater(quest);
      if (next !== quest) {
        changed = true;
        chapterChanged = true;
      }
      return next;
    });
    return chapterChanged ? { ...chapter, quests } : chapter;
  });
  return changed ? { ...project, chapters } : project;
}

function mapQuestEdges(project: Project, mapper: (edge: QuestEdge, quest: Quest) => QuestEdge): Project {
  return {
    ...project,
    chapters: project.chapters.map((chapter) => ({
      ...chapter,
      quests: chapter.quests.map((quest) => {
        let changed = false;
        const edges = quest.edges.map((edge) => {
          const next = mapper(edge, quest);
          if (next !== edge) changed = true;
          return next;
        });
        return changed ? { ...quest, edges } : quest;
      }),
    })),
  };
}

export function addChapter(project: Project, chapter: Chapter): Project {
  return { ...project, chapters: [...project.chapters, chapter] };
}

export function removeChapter(project: Project, chapterId: string): Project {
  const chapter = project.chapters.find((candidate) => candidate.id === chapterId);
  if (!chapter) return project;
  const removedQuestIds = new Set(chapter.quests.map((quest) => quest.id));
  return {
    ...project,
    chapters: project.chapters.filter((candidate) => candidate.id !== chapterId),
    variables: project.variables.filter(
      (variable) =>
        variable.scope !== 'quest' || !variable.questId || !removedQuestIds.has(variable.questId),
    ),
  };
}

export function addQuest(project: Project, chapterId: string, quest: Quest): Project {
  return replaceChapter(project, chapterId, (chapter) => ({
    ...chapter,
    quests: [...chapter.quests, quest],
  }));
}

export function removeQuest(project: Project, questId: string): Project {
  return {
    ...project,
    chapters: project.chapters.map((chapter) =>
      chapter.quests.some((quest) => quest.id === questId)
        ? { ...chapter, quests: chapter.quests.filter((quest) => quest.id !== questId) }
        : chapter,
    ),
    variables: project.variables.filter(
      (variable) => !(variable.scope === 'quest' && variable.questId === questId),
    ),
  };
}

export function removeNode(project: Project, questId: string, nodeId: string): Project {
  return replaceQuest(project, questId, (quest) => ({
    ...quest,
    startNodeId: quest.startNodeId === nodeId ? undefined : quest.startNodeId,
    nodes: quest.nodes.filter((node) => node.id !== nodeId),
    edges: quest.edges
      .filter((edge) => edge.source !== nodeId && edge.target !== nodeId)
      .map((edge) => {
        const conditions = edge.conditions.filter(
          (condition) => !(condition.subject === 'visited' && condition.nodeId === nodeId),
        );
        return conditions.length === edge.conditions.length ? edge : { ...edge, conditions };
      }),
  }));
}

export function removeEdge(project: Project, questId: string, edgeId: string): Project {
  return replaceQuest(project, questId, (quest) =>
    quest.edges.some((edge) => edge.id === edgeId)
      ? { ...quest, edges: quest.edges.filter((edge) => edge.id !== edgeId) }
      : quest,
  );
}

export function addWorldEntity(project: Project, entity: WorldEntity): Project {
  return { ...project, world: [...project.world, entity] };
}

export function updateWorldEntity(
  project: Project,
  entityId: string,
  patch: Partial<WorldEntity>,
): Project {
  let changed = false;
  const world = project.world.map((entity) => {
    if (entity.id !== entityId) return entity;
    changed = true;
    return { ...entity, ...patch };
  });
  return changed ? { ...project, world } : project;
}

export function removeWorldEntity(project: Project, entityId: string): Project {
  const entity = project.world.find((candidate) => candidate.id === entityId);
  if (!entity) return project;
  const kind: WorldEntityKind = entity.kind;
  const cleanedWorld = project.world.filter((candidate) => candidate.id !== entityId);

  const chapters = project.chapters.map((chapter) => ({
    ...chapter,
    quests: chapter.quests.map((quest) => {
      let changed = false;
      const nodes = quest.nodes.map((node) => {
        let nodeChanged = false;
        let npcIds = node.npcIds;
        if (kind === 'npc' && npcIds.includes(entityId)) {
          npcIds = npcIds.filter((id) => id !== entityId);
          nodeChanged = true;
        }
        let locationId = node.locationId;
        if (kind === 'location' && locationId === entityId) {
          locationId = undefined;
          nodeChanged = true;
        }
        let dialogue = node.dialogue;
        if (kind === 'npc' && dialogue?.some((line) => line.speakerId === entityId)) {
          dialogue = dialogue.map((line) =>
            line.speakerId === entityId ? { ...line, speakerId: undefined } : line,
          );
          nodeChanged = true;
        }
        if (!nodeChanged) return node;
        changed = true;
        return { ...node, npcIds, locationId, dialogue };
      });

      const edges = quest.edges.map((edge) => {
        let edgeChanged = false;
        let conditions = edge.conditions;
        let effects = edge.effects;
        if (kind === 'item') {
          const nextConditions = conditions.filter((condition) => condition.itemId !== entityId);
          if (nextConditions.length !== conditions.length) {
            conditions = nextConditions;
            edgeChanged = true;
          }
          const nextEffects = effects.filter((effect) => effect.itemId !== entityId);
          if (nextEffects.length !== effects.length) {
            effects = nextEffects;
            edgeChanged = true;
          }
        }
        if (!edgeChanged) return edge;
        changed = true;
        return { ...edge, conditions, effects };
      });

      return changed ? { ...quest, nodes, edges } : quest;
    }),
  }));

  return { ...project, world: cleanedWorld, chapters };
}

export function addVariable(project: Project, variable: VariableDef): Project {
  return { ...project, variables: [...project.variables, variable] };
}

export function updateVariable(
  project: Project,
  variableId: string,
  patch: Partial<VariableDef>,
): Project {
  let changed = false;
  const variables = project.variables.map((variable) => {
    if (variable.id !== variableId) return variable;
    changed = true;
    return { ...variable, ...patch };
  });
  return changed ? { ...project, variables } : project;
}

export function removeVariable(project: Project, variableId: string): Project {
  const withoutVariable = {
    ...project,
    variables: project.variables.filter((variable) => variable.id !== variableId),
  };
  return mapQuestEdges(withoutVariable, (edge) => {
    const conditions = edge.conditions.filter((condition) => condition.variableId !== variableId);
    const effects = edge.effects.filter((effect) => effect.variableId !== variableId);
    if (conditions.length === edge.conditions.length && effects.length === edge.effects.length) {
      return edge;
    }
    return { ...edge, conditions, effects };
  });
}

export function isQuestEmpty(quest: Quest): boolean {
  return quest.nodes.length === 0;
}

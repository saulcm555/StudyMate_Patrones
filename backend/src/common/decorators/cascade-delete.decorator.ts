/**
 * Decorator: @CascadeDelete (Patrón Decorator)
 * 
 * PROPÓSITO ESENCIAL:
 * Elimina automáticamente entidades relacionadas para prevenir datos huérfanos.
 * PREVIENE: Referencias rotas y violaciones de integridad referencial.
 * 
 * PROBLEMA REAL:
 * - Usuario elimina una materia
 * - Quedan tasks, alerts, attachments huérfanos apuntando a materia inexistente
 * - Base de datos inconsistente, queries fallan
 * 
 * IMPACTO: Sin este decorator, hay que recordar eliminar manualmente todas las
 * entidades relacionadas en cada método remove(), lo cual es muy propenso a errores.
 * 
 * @example
 * ```typescript
 * @CascadeDelete(['tasks', 'alerts'])
 * async remove(id: string) {
 *   // Automáticamente elimina tasks y alerts antes de eliminar la materia
 *   return this.repository.delete(id);
 * }
 * ```
 */


/**
 * Busca el repositorio principal en el contexto del servicio
 */
export function findMainRepository(context: any): any | null {
  const repositoryName = Object.keys(context).find(
    (key) => key.includes('Repository') || key.includes('repository'),
  );
  return repositoryName ? context[repositoryName] : null;
}

/**
 * Carga la entidad con sus relaciones desde el repositorio
 */
export async function loadEntityWithRelations(
  repository: any,
  id: string,
  relations: string[],
  context: any,
): Promise<any | null> {
  const idField = context.getIdField?.() || 'id';
  return repository.findOne({
    where: { [idField]: id },
    relations,
  });
}

/**
 * Elimina una relación específica (colección o entidad única)
 */
export async function removeRelation(
  context: any,
  relationName: string,
  relatedData: any,
): Promise<void> {
  const relatedRepository = context[`${relationName}Repository`];
  if (!relatedRepository) {
    return;
  }
  await relatedRepository.remove(relatedData);
}

/**
 * Procesa y elimina todas las entidades relacionadas
 */
export async function removeRelatedEntities(
  context: any,
  entity: any,
  relations: string[],
): Promise<void> {
  for (const relation of relations) {
    const relatedData = entity[relation];
    if (!relatedData) {
      continue;
    }
    await removeRelation(context, relation, relatedData);
  }
}

// ============ DECORATOR PRINCIPAL ============

export function CascadeDelete(relations: string[]) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const id = args[0];
      await processCascadeDelete(this, id, relations);
      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}

/**
 * Lógica principal de eliminación en cascada (extraída para reducir complejidad)
 */
export async function processCascadeDelete(
  context: any,
  id: string,
  relations: string[],
): Promise<void> {
  if (!id || relations.length === 0) {
    return;
  }

  const repository = findMainRepository(context);
  if (!repository) {
    return;
  }

  const entity = await loadEntityWithRelations(repository, id, relations, context);
  if (!entity) {
    return;
  }

  await removeRelatedEntities(context, entity, relations);
}

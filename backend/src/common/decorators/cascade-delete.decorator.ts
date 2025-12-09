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
export function CascadeDelete(relations: string[]) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      // Extraer el ID del primer argumento (normalmente es el ID)
      const id = args[0];

      if (id && relations.length > 0) {
        // Buscar la entidad con sus relaciones
        const repositoryName = Object.keys(this).find(key => 
          key.includes('Repository') || key.includes('repository')
        );

        if (repositoryName && this[repositoryName]) {
          const repository = this[repositoryName];
          
          // Cargar la entidad con sus relaciones
          const entity = await repository.findOne({
            where: { [this.getIdField?.() || 'id']: id },
            relations,
          });

          if (entity) {
            // Eliminar entidades relacionadas
            for (const relation of relations) {
              if (entity[relation] && Array.isArray(entity[relation])) {
                // Si es una colección, eliminar todos los elementos
                const relatedRepository = this[`${relation}Repository`];
                if (relatedRepository) {
                  await relatedRepository.remove(entity[relation]);
                }
              } else if (entity[relation]) {
                // Si es una relación única, eliminarla
                const relatedRepository = this[`${relation}Repository`];
                if (relatedRepository) {
                  await relatedRepository.remove(entity[relation]);
                }
              }
            }
          }
        }
      }

      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}

/**
 * Decorator: @TransformDates (Patrón Decorator)
 * 
 * PROPÓSITO ESENCIAL:
 * Normaliza automáticamente las fechas a medianoche (00:00:00) para comparaciones consistentes.
 * PREVIENE: Bugs sutiles donde comparaciones de fechas fallan por diferencias de hora/minuto.
 * 
 * PROBLEMA REAL:
 * - Usuario envía: "2024-01-15T14:30:00.000Z" (2pm)
 * - Backend compara con: "2024-01-15T00:00:00.000Z" (medianoche)
 * - Resultado: Comparación incorrecta, validaciones fallan
 * 
 * IMPACTO: Sin este decorator, hay que normalizar manualmente en cada método,
 * y un olvido causa bugs difíciles de detectar en producción.
 * 
 * @example
 * ```typescript
 * @TransformDates(['dueDate', 'startDate'])
 * async create(dto: CreateTaskDto) {
 *   // dto.dueDate y dto.startDate ya están normalizadas
 *   return this.repository.save(dto);
 * }
 * ```
 */
export function TransformDates(dateFields: string[]) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      // Buscar objetos que contengan campos de fecha
      args.forEach(arg => {
        if (arg && typeof arg === 'object') {
          dateFields.forEach(field => {
            if (field in arg && arg[field]) {
              const date = new Date(arg[field]);
              // Normalizar a medianoche
              date.setHours(0, 0, 0, 0);
              arg[field] = date;
            }
          });
        }
      });

      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}

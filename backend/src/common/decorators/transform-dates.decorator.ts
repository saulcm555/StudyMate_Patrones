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

/**
 * Normaliza una fecha a medianoche (00:00:00.000)
 */
export function normalizeToMidnight(dateValue: any): Date {
  const date = new Date(dateValue);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * Transforma los campos de fecha en un objeto dado
 */
export function transformDateFieldsInObject(obj: any, dateFields: string[]): void {
  if (!obj || typeof obj !== 'object') {
    return;
  }
  
  for (const field of dateFields) {
    if (field in obj && obj[field]) {
      obj[field] = normalizeToMidnight(obj[field]);
    }
  }
}

/**
 * Procesa todos los argumentos buscando campos de fecha para normalizar
 */
export function processArguments(args: any[], dateFields: string[]): void {
  for (const arg of args) {
    transformDateFieldsInObject(arg, dateFields);
  }
}

export function TransformDates(dateFields: string[]) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      processArguments(args, dateFields);
      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}


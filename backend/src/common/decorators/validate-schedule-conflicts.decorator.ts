/**
 * Decorator: @ValidateScheduleConflicts (Patrón Decorator)
 * 
 * PROPÓSITO ESENCIAL:
 * Valida automáticamente que no existan conflictos de horario antes de crear/actualizar materias.
 * PREVIENE: Que el usuario se inscriba en materias con horarios sobrelapados.
 * 
 * IMPACTO: Sin este decorator, hay que llamar manualmente checkScheduleConflicts() en cada método,
 * lo cual puede olvidarse fácilmente causando datos inconsistentes.
 * 
 * ANTES (sin decorator):
 * ```typescript
 * async create(dto: CreateSubjectDto, user: JwtPayload) {
 *   await this.checkScheduleConflicts(dto.schedule, user.sub); // ¡Fácil de olvidar!
 *   return this.repository.save(dto);
 * }
 * ```
 * 
 * DESPUÉS (con decorator):
 * ```typescript
 * @ValidateScheduleConflicts()
 * async create(dto: CreateSubjectDto, user: JwtPayload) {
 *   return this.repository.save(dto); // Validación automática
 * }
 * ```
 */
export function ValidateScheduleConflicts() {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor,
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      // Buscar el DTO en los argumentos (normalmente primer parámetro)
      const dto = args.find(arg => arg && typeof arg === 'object' && 'schedule' in arg);
      
      // Buscar el user en los argumentos
      const user = args.find(arg => arg && typeof arg === 'object' && 'sub' in arg);

      if (dto?.schedule && user?.sub) {
        // this es el servicio, debe tener checkScheduleConflicts
        if (typeof this.checkScheduleConflicts === 'function') {
          // Extraer el ID de la materia si es update (para excluirla de la validación)
          const subjectId = args.find(arg => typeof arg === 'string');
          await this.checkScheduleConflicts(dto.schedule, user.sub, subjectId);
        }
      }

      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}

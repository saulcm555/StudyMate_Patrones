/**
 * Decoradores Esenciales del Sistema (Patrón Decorator)
 * 
 * Estos decoradores NO son "nice to have" - son CRÍTICOS para:
 * 1. Seguridad (ValidateOwnership)
 * 2. Integridad de datos (ValidateScheduleConflicts, CascadeDelete)
 * 3. Consistencia (TransformDates)
 * 
 * Sin estos decoradores, el código es propenso a:
 * - Vulnerabilidades de seguridad
 * - Bugs sutiles de fechas
 * - Datos huérfanos en la BD
 * - Conflictos de horario no detectados
 */

export { ValidateOwnership } from './validate-ownership.decorator';
export { ValidateScheduleConflicts } from './validate-schedule-conflicts.decorator';
export { TransformDates } from './transform-dates.decorator';
export { CascadeDelete } from './cascade-delete.decorator';

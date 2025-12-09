import { BadRequestException } from '@nestjs/common';
import type { ScheduleItem } from '../../subjects/entities/subject.entity';

/**
 * Validadores de dominio reutilizables
 * Estos validadores encapsulan lógica de negocio compleja
 * que antes estaba mezclada en los servicios
 */
export class DomainValidators {
  /**
   * Valida que dos horarios no se solapen
   */
  static doSchedulesOverlap(
    schedule1: ScheduleItem,
    schedule2: ScheduleItem,
  ): boolean {
    // Si no son el mismo día, no hay solapamiento
    if (schedule1.day !== schedule2.day) {
      return false;
    }

    // Convertir las horas a minutos desde medianoche
    const timeToMinutes = (time: string): number => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };

    const start1 = timeToMinutes(schedule1.start);
    const end1 = timeToMinutes(schedule1.end);
    const start2 = timeToMinutes(schedule2.start);
    const end2 = timeToMinutes(schedule2.end);

    // Hay solapamiento si un horario empieza antes de que termine el otro
    return start1 < end2 && end1 > start2;
  }

  /**
   * Valida que los horarios sean válidos (formato y lógica)
   */
  static validateScheduleFormat(schedules: ScheduleItem[]): void {
    if (!schedules || schedules.length === 0) {
      return;
    }

    const validDays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;

    for (const schedule of schedules) {
      // Validar día
      if (!validDays.includes(schedule.day)) {
        throw new BadRequestException(
          `Invalid day: ${schedule.day}. Must be one of: ${validDays.join(', ')}`,
        );
      }

      // Validar formato de hora
      if (!timeRegex.test(schedule.start) || !timeRegex.test(schedule.end)) {
        throw new BadRequestException(
          `Invalid time format. Expected HH:MM format.`,
        );
      }

      // Validar que end > start
      const [startH, startM] = schedule.start.split(':').map(Number);
      const [endH, endM] = schedule.end.split(':').map(Number);
      const startMinutes = startH * 60 + startM;
      const endMinutes = endH * 60 + endM;

      if (endMinutes <= startMinutes) {
        throw new BadRequestException(
          `End time must be after start time for ${schedule.day}`,
        );
      }
    }
  }

  /**
   * Valida que no haya horarios duplicados en el mismo array
   */
  static validateNoDuplicateSchedules(schedules: ScheduleItem[]): void {
    if (!schedules || schedules.length <= 1) {
      return;
    }

    for (let i = 0; i < schedules.length; i++) {
      for (let j = i + 1; j < schedules.length; j++) {
        if (this.doSchedulesOverlap(schedules[i], schedules[j])) {
          throw new BadRequestException(
            `Schedule conflict detected: ${schedules[i].day} ${schedules[i].start}-${schedules[i].end} overlaps with ${schedules[j].day} ${schedules[j].start}-${schedules[j].end}`,
          );
        }
      }
    }
  }
}

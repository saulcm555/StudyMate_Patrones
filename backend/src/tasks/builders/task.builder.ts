import { BadRequestException } from '@nestjs/common';
import { Task } from '../entities/task.entity';
import { CreateTaskDto } from '../dto/create-task.dto';
import { UpdateTaskDto } from '../dto/update-task.dto';
import { Subject } from '../../subjects/entities/subject.entity';
import { Repository } from 'typeorm';

/**
 * TaskBuilder - Patrón Builder
 * 
 * Responsabilidad: Construir y validar objetos Task de manera consistente
 * Centraliza la lógica de normalización de fechas y validaciones de negocio
 * Evita duplicación entre métodos create y update
 */
export class TaskBuilder {
  private taskData: Partial<Task> = {};
  private startDate?: Date;
  private deliveryDate?: Date;

  constructor(private readonly taskRepository: Repository<Task>) {}

  /**
   * Establece los datos básicos desde el DTO
   */
  fromDto(dto: CreateTaskDto | UpdateTaskDto): this {
    this.taskData = { ...dto } as Partial<Task>;
    
    // Normalizar fechas si existen
    if ('start_date' in dto && dto.start_date !== undefined && dto.start_date !== null) {
      this.startDate = this.normalizeDate(dto.start_date);
    }
    if ('delivery_date' in dto && dto.delivery_date !== undefined && dto.delivery_date !== null) {
      this.deliveryDate = this.normalizeDate(dto.delivery_date);
    }

    return this;
  }

  /**
   * Establece los datos desde una tarea existente (para update)
   */
  fromExistingTask(task: Task): this {
    this.taskData = { ...task };
    this.startDate = this.normalizeDate(task.start_date);
    this.deliveryDate = this.normalizeDate(task.delivery_date);
    return this;
  }

  /**
   * Asocia la materia a la tarea
   */
  withSubject(subject: Subject): this {
    this.taskData.subject = subject;
    this.taskData.subjectId = subject.subjectId;
    return this;
  }

  /**
   * Actualiza con datos parciales (para update)
   */
  mergeWith(dto: UpdateTaskDto): this {
    Object.assign(this.taskData, dto);
    
    // Actualizar fechas si vienen en el DTO
    if (dto.start_date !== undefined && dto.start_date !== null) {
      this.startDate = this.normalizeDate(dto.start_date as Date);
    }
    if (dto.delivery_date !== undefined && dto.delivery_date !== null) {
      this.deliveryDate = this.normalizeDate(dto.delivery_date as Date);
    }

    return this;
  }

  /**
   * Valida las reglas de negocio de las fechas
   * Las validaciones de formato ya se hicieron en el DTO
   */
  validateBusinessRules(): this {
    if (!this.startDate || !this.deliveryDate) {
      throw new BadRequestException('Start date and delivery date are required');
    }

    const today = this.normalizeDate(new Date());

    // Validar que la fecha de inicio no sea pasada
    if (this.startDate < today) {
      throw new BadRequestException('Start date cannot be in the past');
    }

    // Validar que la fecha de entrega sea igual o posterior a la fecha de inicio
    if (this.deliveryDate < this.startDate) {
      throw new BadRequestException(
        'Delivery date must be equal to or after start date',
      );
    }

    return this;
  }

  /**
   * Construye la entidad Task final
   */
  build(): Task {
    // Asignar las fechas normalizadas
    if (this.startDate) {
      this.taskData.start_date = this.startDate;
    }
    if (this.deliveryDate) {
      this.taskData.delivery_date = this.deliveryDate;
    }

    return this.taskRepository.create(this.taskData);
  }

  /**
   * Normaliza una fecha eliminando las horas
   * Maneja tanto strings como objetos Date
   */
  private normalizeDate(date: string | Date): Date {
    const normalized = typeof date === 'string' ? new Date(date) : new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  }
}

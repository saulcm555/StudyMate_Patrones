import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository, FindOptionsWhere } from 'typeorm';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task } from './entities/task.entity';
import { Subject } from '../subjects/entities/subject.entity';
import { JwtPayload } from '@supabase/supabase-js';
import { AlertsService } from '../alerts/alerts.service';
import { TaskBuilder } from './builders/task.builder';
import { TransformDates } from '../common/decorators';
import { BaseCrudService } from '../common/base/base-crud.service';

@Injectable()
export class TasksService extends BaseCrudService<Task, CreateTaskDto, UpdateTaskDto> {
  constructor(
    @InjectRepository(Task)
    taskRepository: Repository<Task>,
    @InjectRepository(Subject)
    private readonly subjectRepository: Repository<Subject>,

    @Inject(forwardRef(() => AlertsService))
    private readonly alertsService: AlertsService,
  ) {
    super(taskRepository, 'Task', 'task_id');
  }

  // ==================== HOOKS DEL TEMPLATE METHOD ====================

  /**
   * Hook: Validar que la materia existe antes de crear
   */
  protected async validateCreate(createTaskDto: CreateTaskDto): Promise<void> {
    const subject = await this.subjectRepository.findOne({
      where: { subjectId: createTaskDto.subjectId },
    });

    if (!subject) {
      throw new NotFoundException(
        `Subject with ID ${createTaskDto.subjectId} not found`,
      );
    }
  }

  /**
   * Hook: Preparar tarea usando TaskBuilder
   */
  @TransformDates(['dueDate', 'startDate'])
  protected async prepareEntityForCreate(createTaskDto: CreateTaskDto): Promise<Task> {
    const subject = await this.subjectRepository.findOne({
      where: { subjectId: createTaskDto.subjectId },
    });

    // Usar el Builder para construir y validar la tarea
    const task = new TaskBuilder(this.repository)
      .fromDto(createTaskDto)
      .withSubject(subject!)
      .validateBusinessRules()
      .build();

    return task;
  }

  /**
   * Hook: Generar alertas después de crear tarea
   */
  protected async afterCreate(task: Task): Promise<void> {
    await this.alertsService.generateAlerts();
  }

  /**
   * Hook: Incluir relación 'subject' al buscar
   */
  protected buildFindOneOptions(id: string | number): {
    where: FindOptionsWhere<Task>;
    relations?: string[];
  } {
    return {
      where: { task_id: id as string } as FindOptionsWhere<Task>,
      relations: ['subject'],
    };
  }

  /**
   * Hook: Validar que la nueva materia existe antes de actualizar
   */
  protected async validateUpdate(
    task: Task,
    updateTaskDto: UpdateTaskDto,
  ): Promise<void> {
    // Si se está actualizando la materia, verificar que existe
    if (
      'subjectId' in updateTaskDto &&
      updateTaskDto.subjectId &&
      updateTaskDto.subjectId !== task.subjectId
    ) {
      const subject = await this.subjectRepository.findOne({
        where: { subjectId: updateTaskDto.subjectId as string },
      });

      if (!subject) {
        throw new NotFoundException(
          `Subject with ID ${updateTaskDto.subjectId} not found`,
        );
      }
    }
  }

  /**
   * Hook: Preparar tarea actualizada usando TaskBuilder
   */
  @TransformDates(['dueDate', 'startDate'])
  protected async prepareEntityForUpdate(
    task: Task,
    updateTaskDto: UpdateTaskDto,
  ): Promise<Task> {
    // Si se está actualizando la materia, cargarla
    if (
      'subjectId' in updateTaskDto &&
      updateTaskDto.subjectId &&
      updateTaskDto.subjectId !== task.subjectId
    ) {
      const subject = await this.subjectRepository.findOne({
        where: { subjectId: updateTaskDto.subjectId as string },
      });

      task.subject = subject!;
      task.subjectId = updateTaskDto.subjectId as string;
    }

    // Usar el Builder para validar y actualizar la tarea
    const updatedTask = new TaskBuilder(this.repository)
      .fromExistingTask(task)
      .mergeWith(updateTaskDto)
      .validateBusinessRules()
      .build();

    return updatedTask;
  }

  // ==================== MÉTODOS ESPECÍFICOS DE TASKS ====================

  // ==================== MÉTODOS ESPECÍFICOS DE TASKS ====================

  async findAll(user: JwtPayload): Promise<Task[]> {
    return await this.repository.find({
      where: { subject: { student: { studentId: user.sub } } },
      relations: ['subject'],
    });
  }

  async findByAlertRange(start: Date, end: Date) {
    // Obtener todas las tareas que vencen en el rango, incluyendo su materia
    // No filtramos por alertas aquí, eso se hace en el servicio de alertas
    return await this.repository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.subject', 'subject')
      .where('task.delivery_date BETWEEN :start AND :end', { start, end })
      .andWhere('task.state != :completed', { completed: 'completed' })
      .andWhere('task.state != :cancelled', { cancelled: 'cancelled' })
      .getMany();
  }

  async findBySubject(subjectId: string): Promise<Task[]> {
    return await this.repository.find({
      where: { subject: { subjectId } },
      relations: ['subject'],
    });
  }
}

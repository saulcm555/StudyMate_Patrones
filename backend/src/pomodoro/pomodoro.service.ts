import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { CreatePromodoroSessionDto } from './dto/create-pomodoro-session.dto';
import { UpdatePromodoroSessionDto } from './dto/update-pomodoro-session.dto';
import { PromodoroSession } from './entities/pomodoro-session.entity';
import { Task } from '../tasks/entities/task.entity';
import { BaseCrudService } from '../common/base/base-crud.service';

@Injectable()
export class PromodoroService extends BaseCrudService<
  PromodoroSession,
  CreatePromodoroSessionDto,
  UpdatePromodoroSessionDto
> {
  constructor(
    @InjectRepository(PromodoroSession)
    pomodoroRepository: Repository<PromodoroSession>,
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
  ) {
    super(pomodoroRepository, 'Pomodoro session', 'session_id');
  }

  // ==================== HOOKS DEL TEMPLATE METHOD ====================

  /**
   * Hook: Validar que la tarea existe antes de crear
   */
  protected async validateCreate(createPromodoroSessionDto: CreatePromodoroSessionDto): Promise<void> {
    const task = await this.taskRepository.findOne({
      where: { task_id: createPromodoroSessionDto.taskId },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${createPromodoroSessionDto.taskId} not found`);
    }
  }

  /**
   * Hook: Preparar sesión con la tarea
   */
  protected async prepareEntityForCreate(createPromodoroSessionDto: CreatePromodoroSessionDto): Promise<PromodoroSession> {
    const task = await this.taskRepository.findOne({
      where: { task_id: createPromodoroSessionDto.taskId },
    });

    const session = this.repository.create({
      ...createPromodoroSessionDto,
      task: task!,
    });

    return session;
  }

  /**
   * Hook: Incluir relación 'task' al buscar
   */
  protected buildFindOneOptions(id: string | number): {
    where: FindOptionsWhere<PromodoroSession>;
    relations?: string[];
  } {
    return {
      where: { session_id: id as string } as FindOptionsWhere<PromodoroSession>,
      relations: ['task'],
    };
  }

  /**
   * Hook: Validar end_session > start_session
   */
  protected async validateUpdate(
    session: PromodoroSession,
    updatePromodoroSessionDto: UpdatePromodoroSessionDto,
  ): Promise<void> {
    if (updatePromodoroSessionDto.end_session) {
      const endDate = new Date(updatePromodoroSessionDto.end_session);
      const startDate = new Date(session.start_session);

      if (endDate <= startDate) {
        throw new BadRequestException('End session must be after start session');
      }
    }
  }

  // ==================== MÉTODOS ESPECÍFICOS DE POMODORO ====================

  async findAll(userId: string): Promise<PromodoroSession[]> {
    return await this.repository.find({
      relations: ['task', 'task.subject', 'task.subject.student'],
      where: {
        task: {
          subject: {
            student: {
              studentId: userId,
            },
          },
        },
      },
      order: { start_session: 'DESC' },
    });
  }

  async findByTask(taskId: string, userId: string): Promise<PromodoroSession[]> {
    const task = await this.taskRepository.findOne({
      where: { task_id: taskId },
      relations: ['subject', 'subject.student'],
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    // Verificar que la tarea pertenece al estudiante autenticado
    if (task.subject.student.studentId !== userId) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }

    return await this.repository.find({
      where: { task: { task_id: taskId } },
      relations: ['task'],
      order: { start_session: 'DESC' },
    });
  }

  //Estadisticas por tarea
  async getStatsByTask(taskId: string, userId: string) {
    const sessions = await this.findByTask(taskId, userId);

    const totalSessions = sessions.length;
    const completedSessions = sessions.filter((s) => s.completed).length;
    const totalMinutes = sessions.reduce((sum, s) => sum + s.duration_min, 0);
    const totalBreaks = sessions.reduce((sum, s) => sum + s.breaks_taken, 0);

    return {
      taskId,
      totalSessions,
      completedSessions,
      totalMinutes,
      totalBreaks,
      averageMinutesPerSession: totalSessions > 0 ? totalMinutes / totalSessions : 0,
    };
  }
}

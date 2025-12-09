import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { CreateSubjectDto } from './dto/create-subject.dto';
import { UpdateSubjectDto } from './dto/update-subject.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, FindOptionsWhere } from 'typeorm';
import { Subject } from './entities/subject.entity';
import { UsersService } from '../users/users.service';
import { JwtPayload } from '@supabase/supabase-js';
import type { ScheduleItem } from './entities/subject.entity';
import { DomainValidators } from '../common/validators/domain-validators';
import { ValidateScheduleConflicts } from '../common/decorators';
import { BaseCrudService } from '../common/base/base-crud.service';

@Injectable()
export class SubjectsService extends BaseCrudService<Subject, CreateSubjectDto, UpdateSubjectDto> {
  constructor(
    @InjectRepository(Subject)
    subjectsRepository: Repository<Subject>,

    private readonly studentsService: UsersService,
  ) {
    super(subjectsRepository, 'Subject', 'subjectId');
  }

  // ==================== MÉTODOS AUXILIARES ====================

  /**
   * Verifica conflictos de horario con otras materias del estudiante
   * Refactorizado: Usa DomainValidators para la lógica de solapamiento
   */
  async checkScheduleConflicts(
    schedules: ScheduleItem[],
    userId: string,
    excludeSubjectId?: string,
  ): Promise<void> {
    if (!schedules || schedules.length === 0) {
      return;
    }

    // Validar formato y duplicados internos usando DomainValidators
    DomainValidators.validateScheduleFormat(schedules);
    DomainValidators.validateNoDuplicateSchedules(schedules);

    // Obtener todas las materias del estudiante excepto la que se está actualizando
    const whereCondition: any = { student: { studentId: userId } };
    if (excludeSubjectId) {
      whereCondition.subjectId = Not(excludeSubjectId);
    }

    const existingSubjects = await this.repository.find({
      where: whereCondition,
    });

    // Verificar cada horario de la nueva/actualizada materia contra las existentes
    for (const newSchedule of schedules) {
      for (const subject of existingSubjects) {
        if (!subject.schedule) continue;
        
        for (const existingSchedule of subject.schedule) {
          // Usar DomainValidators en lugar de método privado
          if (DomainValidators.doSchedulesOverlap(newSchedule, existingSchedule)) {
            throw new BadRequestException(
              `Conflicto de horario detectado: El horario ${newSchedule.day} ${newSchedule.start}-${newSchedule.end} se solapa con la materia "${subject.name}" (${existingSchedule.day} ${existingSchedule.start}-${existingSchedule.end})`,
            );
          }
        }
      }
    }
  }

  // ==================== HOOKS DEL TEMPLATE METHOD ====================

  /**
   * Hook: Validar que el estudiante existe antes de crear
   */
  @ValidateScheduleConflicts()
  protected async validateCreate(createSubjectDto: CreateSubjectDto, userId?: string): Promise<void> {
    // El decorator @ValidateScheduleConflicts ya valida conflictos
    // Aquí solo verificamos que el estudiante existe
    await this.studentsService.findOne(userId!);
  }

  /**
   * Hook: Preparar materia con estudiante antes de crear
   */
  protected async prepareEntityForCreate(createSubjectDto: CreateSubjectDto, userId?: string): Promise<Subject> {
    const student = await this.studentsService.findOne(userId!);
    const subject = this.repository.create({
      ...createSubjectDto,
      student,
    });
    return subject;
  }

  /**
   * Hook: Validar conflictos de horario antes de actualizar
   */
  @ValidateScheduleConflicts()
  protected async validateUpdate(subject: Subject, updateSubjectDto: UpdateSubjectDto): Promise<void> {
    // El decorator @ValidateScheduleConflicts ya valida conflictos
  }

  // ==================== MÉTODOS ESPECÍFICOS DE SUBJECTS ====================

  // ==================== MÉTODOS ESPECÍFICOS DE SUBJECTS ====================

  async findAll(user: JwtPayload): Promise<Subject[]> {
    return await this.repository.find({
      where: { student: { studentId: user.sub } },
    });
  }
}

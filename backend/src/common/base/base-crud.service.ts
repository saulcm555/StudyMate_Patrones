import { NotFoundException, BadRequestException } from '@nestjs/common';
import { Repository, FindOptionsWhere, DeepPartial } from 'typeorm';

/**
 * Base Service con Template Method Pattern (Patrón de Comportamiento)
 * 
 * PROPÓSITO:
 * Define el esqueleto del algoritmo CRUD, permitiendo que las subclases
 * personalicen pasos específicos sin cambiar la estructura general.
 * 
 * PROBLEMA QUE RESUELVE:
 * - Duplicación de código CRUD en TasksService, SubjectsService, PomodoroService
 * - Cada servicio tiene ~80% del mismo código (findOne, remove, validaciones)
 * - Inconsistencias en manejo de errores y validaciones
 * 
 * BENEFICIOS:
 * - ✅ Elimina duplicación: 40+ líneas por servicio → 0 líneas
 * - ✅ Comportamiento consistente en todos los servicios
 * - ✅ Fácil de extender: solo sobrescribe los hooks necesarios
 * - ✅ Reutilización: nuevo servicio = 5 líneas vs 100 líneas
 */
export abstract class BaseCrudService<
  TEntity extends { [key: string]: any },
  TCreateDto extends DeepPartial<TEntity>,
  TUpdateDto extends DeepPartial<TEntity>,
> {
  /**
   * Constructor que recibe el repositorio de TypeORM
   * Las subclases deben pasar su repository en super()
   */
  constructor(
    protected readonly repository: Repository<TEntity>,
    private readonly entityName: string,
    private readonly idField: keyof TEntity = 'id' as keyof TEntity,
  ) {}

  // ==================== TEMPLATE METHODS ====================
  // Estos métodos definen el ALGORITMO completo con hooks personalizables

  /**
   * TEMPLATE METHOD: Create
   * 
   * Algoritmo:
   * 1. Validar DTO (hook)
   * 2. Preparar entidad (hook)
   * 3. Guardar entidad
   * 4. Post-procesamiento (hook)
   */
  async create(createDto: TCreateDto, userId?: string): Promise<TEntity> {
    // Hook 1: Validaciones personalizadas
    await this.validateCreate(createDto, userId);

    // Hook 2: Preparar entidad (puede cargar relaciones, etc.)
    const entity = await this.prepareEntityForCreate(createDto, userId);

    // Guardar
    const savedEntity = await this.repository.save(entity as DeepPartial<TEntity>);

    // Hook 3: Post-procesamiento (generar alertas, enviar notificaciones, etc.)
    await this.afterCreate(savedEntity);

    return savedEntity;
  }

  /**
   * TEMPLATE METHOD: FindOne
   * 
   * Algoritmo:
   * 1. Construir opciones de búsqueda (hook)
   * 2. Buscar en BD
   * 3. Validar existencia
   * 4. Post-procesamiento (hook)
   */
  async findOne(id: string | number, userId?: string): Promise<TEntity> {
    // Hook 1: Construir opciones de búsqueda (incluir relaciones, filtros, etc.)
    const findOptions = this.buildFindOneOptions(id, userId);

    const entity = await this.repository.findOne(findOptions);

    if (!entity) {
      throw new NotFoundException(
        `${this.entityName} with ID ${id} not found`,
      );
    }

    // Hook 2: Post-procesamiento (transformaciones, validaciones adicionales)
    return this.afterFindOne(entity);
  }

  /**
   * TEMPLATE METHOD: Update
   * 
   * Algoritmo:
   * 1. Buscar entidad existente
   * 2. Validar actualización (hook)
   * 3. Preparar entidad actualizada (hook)
   * 4. Guardar
   * 5. Post-procesamiento (hook)
   */
  async update(
    id: string | number,
    updateDto: TUpdateDto,
    userId?: string,
  ): Promise<TEntity> {
    // Buscar entidad
    const entity = await this.findOne(id, userId);

    // Hook 1: Validaciones personalizadas
    await this.validateUpdate(entity, updateDto, userId);

    // Hook 2: Preparar entidad actualizada
    const updatedEntity = await this.prepareEntityForUpdate(
      entity,
      updateDto,
      userId,
    );

    // Guardar
    const savedEntity = await this.repository.save(updatedEntity as DeepPartial<TEntity>);

    // Hook 3: Post-procesamiento
    await this.afterUpdate(savedEntity);

    return savedEntity;
  }

  /**
   * TEMPLATE METHOD: Remove
   * 
   * Algoritmo:
   * 1. Buscar entidad
   * 2. Validar eliminación (hook)
   * 3. Pre-procesamiento (hook - eliminar relaciones, etc.)
   * 4. Eliminar entidad
   * 5. Post-procesamiento (hook)
   */
  async remove(id: string | number, userId?: string): Promise<void> {
    // Buscar entidad
    const entity = await this.findOne(id, userId);

    // Hook 1: Validaciones personalizadas
    await this.validateRemove(entity, userId);

    // Hook 2: Pre-procesamiento (eliminar relaciones en cascada, etc.)
    await this.beforeRemove(entity);

    // Eliminar
    await this.repository.remove(entity);

    // Hook 3: Post-procesamiento (limpiar cache, notificar, etc.)
    await this.afterRemove(entity);
  }

  // ==================== HOOKS (Métodos que las subclases pueden sobrescribir) ====================

  /**
   * Hook: Validar antes de crear
   * Override para agregar validaciones personalizadas (ej: verificar que materia existe)
   */
  protected async validateCreate(
    createDto: TCreateDto,
    userId?: string,
  ): Promise<void> {
    // Por defecto, no hace nada
  }

  /**
   * Hook: Preparar entidad antes de crear
   * Override para cargar relaciones, asignar valores por defecto, etc.
   */
  protected async prepareEntityForCreate(
    createDto: TCreateDto,
    userId?: string,
  ): Promise<TEntity> {
    // Por defecto, solo crea la entidad desde el DTO
    return this.repository.create(createDto as DeepPartial<TEntity>) as TEntity;
  }

  /**
   * Hook: Post-procesamiento después de crear
   * Override para generar alertas, enviar notificaciones, etc.
   */
  protected async afterCreate(entity: TEntity): Promise<void> {
    // Por defecto, no hace nada
  }

  /**
   * Hook: Construir opciones de búsqueda para findOne
   * Override para incluir relaciones, filtros adicionales, etc.
   */
  protected buildFindOneOptions(
    id: string | number,
    userId?: string,
  ): { where: FindOptionsWhere<TEntity>; relations?: string[] } {
    return {
      where: { [this.idField]: id } as FindOptionsWhere<TEntity>,
    };
  }

  /**
   * Hook: Post-procesamiento después de buscar
   * Override para transformaciones, validaciones adicionales, etc.
   */
  protected async afterFindOne(entity: TEntity): Promise<TEntity> {
    return entity;
  }

  /**
   * Hook: Validar antes de actualizar
   * Override para validaciones personalizadas
   */
  protected async validateUpdate(
    entity: TEntity,
    updateDto: TUpdateDto,
    userId?: string,
  ): Promise<void> {
    // Por defecto, no hace nada
  }

  /**
   * Hook: Preparar entidad antes de actualizar
   * Override para lógica personalizada de actualización
   */
  protected async prepareEntityForUpdate(
    entity: TEntity,
    updateDto: TUpdateDto,
    userId?: string,
  ): Promise<TEntity> {
    // Por defecto, merge simple
    Object.assign(entity, updateDto);
    return entity;
  }

  /**
   * Hook: Post-procesamiento después de actualizar
   * Override para acciones posteriores (regenerar alertas, etc.)
   */
  protected async afterUpdate(entity: TEntity): Promise<void> {
    // Por defecto, no hace nada
  }

  /**
   * Hook: Validar antes de eliminar
   * Override para validaciones personalizadas
   */
  protected async validateRemove(
    entity: TEntity,
    userId?: string,
  ): Promise<void> {
    // Por defecto, no hace nada
  }

  /**
   * Hook: Pre-procesamiento antes de eliminar
   * Override para eliminar relaciones en cascada, etc.
   */
  protected async beforeRemove(entity: TEntity): Promise<void> {
    // Por defecto, no hace nada
  }

  /**
   * Hook: Post-procesamiento después de eliminar
   * Override para limpiar cache, notificar, etc.
   */
  protected async afterRemove(entity: TEntity): Promise<void> {
    // Por defecto, no hace nada
  }
}

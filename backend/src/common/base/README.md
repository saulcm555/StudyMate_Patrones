# Patrón Template Method - Base CRUD Service

## 📖 ¿Qué es BaseCrudService?

`BaseCrudService` es una **clase base abstracta** que implementa el **patrón Template Method**. Define el esqueleto del algoritmo CRUD (Create, Read, Update, Delete) y permite que las subclases personalicen pasos específicos sin modificar la estructura general.

## 🎯 ¿Por qué usar este patrón?

### Ventajas

✅ **Elimina duplicación masiva**: Cada servicio tenía ~100 líneas de código CRUD repetitivo  
✅ **Comportamiento consistente**: Todos los servicios manejan errores de la misma forma  
✅ **Fácil de extender**: Solo sobrescribes los hooks que necesitas  
✅ **Mantenibilidad**: Un cambio en `BaseCrudService` afecta a todos los servicios  
✅ **Reutilización**: Crear un nuevo servicio CRUD = 5 líneas en lugar de 100

### Casos de uso

- TasksService, SubjectsService, PomodoroService comparten 80% del código CRUD
- Necesitas agregar un nuevo servicio CRUD y no quieres reescribir todo
- Quieres garantizar que todos los servicios manejen errores de forma consistente

## 📂 Estructura del patrón

```
backend/src/common/base/
└── base-crud.service.ts       # Clase base abstracta con Template Methods
```

## 🔧 ¿Cómo funciona?

### 1. Template Methods (Algoritmos completos)

Los **Template Methods** definen el flujo completo de una operación CRUD:

```typescript
async create(createDto, userId) {
  await this.validateCreate(createDto, userId);        // Hook 1
  const entity = await this.prepareEntityForCreate(createDto, userId); // Hook 2
  const saved = await this.repository.save(entity);
  await this.afterCreate(saved);                       // Hook 3
  return saved;
}
```

### 2. Hooks (Métodos personalizables)

Los **hooks** son métodos vacíos (o con implementación básica) que las subclases pueden sobrescribir:

| Hook | Cuándo se ejecuta | Propósito |
|------|-------------------|-----------|
| `validateCreate()` | Antes de crear | Validar DTO, verificar permisos |
| `prepareEntityForCreate()` | Antes de guardar | Cargar relaciones, asignar defaults |
| `afterCreate()` | Después de guardar | Generar alertas, notificaciones |
| `validateUpdate()` | Antes de actualizar | Validaciones personalizadas |
| `prepareEntityForUpdate()` | Antes de guardar | Merge personalizado |
| `afterUpdate()` | Después de actualizar | Regenerar alertas |
| `validateRemove()` | Antes de eliminar | Verificar permisos |
| `beforeRemove()` | Antes de eliminar | Eliminar relaciones en cascada |
| `afterRemove()` | Después de eliminar | Limpiar cache |

## 💡 Ejemplo de uso

### Antes (sin Template Method)

**TasksService tenía ~130 líneas de código repetitivo:**

```typescript
@Injectable()
export class TasksService {
  async create(dto: CreateTaskDto): Promise<Task> {
    // ❌ Validación manual
    const subject = await this.subjectRepository.findOne({ where: { subjectId: dto.subjectId } });
    if (!subject) throw new NotFoundException('Subject not found');

    // ❌ Construcción manual
    const task = this.taskRepository.create({ ...dto, subject });
    
    // ❌ Guardado manual
    const saved = await this.taskRepository.save(task);
    
    // ❌ Post-procesamiento manual
    await this.alertsService.generateAlerts();
    
    return saved;
  }

  async findOne(id: string): Promise<Task> {
    // ❌ Búsqueda manual
    const task = await this.taskRepository.findOne({ where: { task_id: id }, relations: ['subject'] });
    if (!task) throw new NotFoundException(`Task with ID ${id} not found`);
    return task;
  }

  async update(id: string, dto: UpdateTaskDto): Promise<Task> {
    // ❌ Buscar entidad
    const task = await this.findOne(id);
    
    // ❌ Validar relaciones
    if (dto.subjectId) {
      const subject = await this.subjectRepository.findOne({ where: { subjectId: dto.subjectId } });
      if (!subject) throw new NotFoundException('Subject not found');
      task.subject = subject;
    }
    
    // ❌ Merge manual
    Object.assign(task, dto);
    
    // ❌ Guardar
    return await this.taskRepository.save(task);
  }

  async remove(id: string): Promise<void> {
    // ❌ Buscar y eliminar
    const task = await this.findOne(id);
    await this.taskRepository.remove(task);
  }
}
```

### Después (con Template Method)

**TasksService ahora tiene ~30 líneas, solo lo específico:**

```typescript
@Injectable()
export class TasksService extends BaseCrudService<Task, CreateTaskDto, UpdateTaskDto> {
  constructor(
    @InjectRepository(Task) taskRepository: Repository<Task>,
    @InjectRepository(Subject) private subjectRepository: Repository<Subject>,
    @Inject(forwardRef(() => AlertsService)) private alertsService: AlertsService,
  ) {
    super(taskRepository, 'Task', 'task_id'); // ✅ 1 línea para heredar todo el CRUD
  }

  // ✅ Solo sobrescribir lo específico de Tasks

  protected async validateCreate(dto: CreateTaskDto): Promise<void> {
    // Validar que la materia existe
    const subject = await this.subjectRepository.findOne({ where: { subjectId: dto.subjectId } });
    if (!subject) throw new NotFoundException(`Subject with ID ${dto.subjectId} not found`);
  }

  protected async prepareEntityForCreate(dto: CreateTaskDto): Promise<Task> {
    const subject = await this.subjectRepository.findOne({ where: { subjectId: dto.subjectId } });
    const task = new TaskBuilder(this.repository)
      .fromDto(dto)
      .withSubject(subject)
      .validateBusinessRules()
      .build();
    return task;
  }

  protected async afterCreate(task: Task): Promise<void> {
    // Generar alertas después de crear la tarea
    await this.alertsService.generateAlerts();
  }

  protected buildFindOneOptions(id: string) {
    return {
      where: { task_id: id },
      relations: ['subject'], // ✅ Incluir relaciones
    };
  }
}
```

**Resultado:**
- ❌ **Antes**: 130 líneas de código repetitivo
- ✅ **Después**: 30 líneas, solo lógica específica de tareas
- 🎉 **Ahorro**: 77% menos código

## 🔄 Flujo de ejecución

### Ejemplo: `tasksService.create(dto)`

```
1. Usuario llama: tasksService.create(dto)
   ↓
2. BaseCrudService.create() ejecuta:
   ↓
   2.1. await this.validateCreate(dto)
        → TasksService.validateCreate() valida que subject existe
   ↓
   2.2. const entity = await this.prepareEntityForCreate(dto)
        → TasksService.prepareEntityForCreate() usa TaskBuilder
   ↓
   2.3. const saved = await this.repository.save(entity)
        → BaseCrudService guarda la entidad
   ↓
   2.4. await this.afterCreate(saved)
        → TasksService.afterCreate() genera alertas
   ↓
3. Retorna la tarea guardada
```

## 🎯 Casos de uso específicos

### TasksService
- **validateCreate**: Verificar que Subject existe
- **prepareEntityForCreate**: Usar TaskBuilder para validaciones de negocio
- **afterCreate**: Generar alertas automáticamente
- **buildFindOneOptions**: Incluir relación `subject`

### SubjectsService
- **validateCreate**: Validar conflictos de horario con @ValidateScheduleConflicts
- **prepareEntityForCreate**: Cargar Student y asignar al Subject
- **buildFindOneOptions**: Incluir relación `student`

### PomodoroService
- **validateCreate**: Verificar que Task existe
- **validateUpdate**: Validar que `end_session > start_session`
- **buildFindOneOptions**: Incluir relación `task`

## 📊 Comparación ANTES vs DESPUÉS

| Aspecto | Antes | Después |
|---------|-------|---------|
| Líneas por servicio | ~130 líneas | ~30 líneas |
| Código duplicado | 80% duplicado | 0% duplicado |
| Mantenibilidad | Cambiar en 3+ lugares | Cambiar en 1 lugar |
| Consistencia | Manejo de errores inconsistente | 100% consistente |
| Agregar nuevo servicio | Copiar/pegar 100 líneas | Heredar + 5 líneas |

## 🚀 Beneficios técnicos

1. **DRY (Don't Repeat Yourself)**: Elimina duplicación de findOne, remove, validaciones
2. **Open/Closed Principle**: Abierto a extensión (hooks), cerrado a modificación
3. **Single Responsibility**: Cada hook tiene una responsabilidad clara
4. **Facilita testing**: Mockear hooks es más fácil que mockear métodos completos
5. **Escalabilidad**: Agregar un nuevo servicio CRUD es trivial

## ⚠️ Limitaciones

- Solo sirve para servicios que siguen el patrón CRUD estándar
- Si tu servicio tiene lógica muy diferente, puede no ser útil
- Requiere entender el flujo de Template Methods y hooks

## 🔗 Relación con otros patrones

- **Builder**: TasksService usa TaskBuilder en `prepareEntityForCreate()`
- **Decorator**: Los hooks pueden tener decoradores como `@ValidateScheduleConflicts()`
- **Strategy**: Los hooks son como estrategias intercambiables

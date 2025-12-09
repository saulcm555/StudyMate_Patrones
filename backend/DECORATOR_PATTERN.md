# Patrón Decorator (Estructural) - Decoradores Esenciales

## 🎯 **PROPÓSITO DEL PATRÓN**

El patrón Decorator permite **agregar responsabilidades críticas de forma automática y consistente** a los métodos del sistema, sin modificar su código interno. En StudyMate, los decoradores **NO son opcionales** - previenen bugs de seguridad, integridad de datos y consistencia.

---

## ⚠️ **PROBLEMA QUE RESUELVE**

### **ANTES (Sin Decoradores):**

```typescript
async create(dto: CreateSubjectDto, user: JwtPayload) {
  // ❌ PROBLEMA 1: Fácil de olvidar validar conflictos
  await this.checkScheduleConflicts(dto.schedule, user.sub);
  
  // ❌ PROBLEMA 2: Normalización manual de fechas (propensa a errores)
  if (dto.startDate) {
    dto.startDate = new Date(dto.startDate);
    dto.startDate.setHours(0, 0, 0, 0);
  }
  
  // ❌ PROBLEMA 3: No valida ownership, vulnerabilidad de seguridad
  return this.repository.save(dto);
}

async remove(id: string) {
  // ❌ PROBLEMA 4: Olvidar eliminar datos relacionados = datos huérfanos
  const subject = await this.findOne(id);
  // ¿Y las tasks? ¿Y las alerts? ¿Y los attachments?
  await this.repository.delete(id);
}
```

**Consecuencias:**
- ⚠️ Vulnerabilidades de seguridad (usuarios modifican datos de otros)
- ⚠️ Bugs sutiles por fechas sin normalizar
- ⚠️ Conflictos de horario no detectados
- ⚠️ Datos huérfanos en la base de datos

---

## ✅ **SOLUCIÓN (Con Decoradores Esenciales)**

### **1. @ValidateScheduleConflicts** - Previene Horarios Sobrelapados

```typescript
@ValidateScheduleConflicts()
async create(dto: CreateSubjectDto, user: JwtPayload) {
  // ✅ Automáticamente valida conflictos ANTES de ejecutar
  return this.repository.save(dto);
}
```

**¿Qué hace?**
- Intercepta el método antes de ejecutar
- Extrae `dto.schedule` y `user.sub` de los argumentos
- Llama automáticamente a `checkScheduleConflicts()`
- Si hay conflicto, lanza error ANTES de guardar

**Impacto:** Sin este decorator, hay que recordar llamar `checkScheduleConflicts()` en **CADA** método que modifique horarios.

---

### **2. @TransformDates** - Normaliza Fechas Automáticamente

```typescript
@TransformDates(['dueDate', 'startDate'])
async create(dto: CreateTaskDto) {
  // ✅ dto.dueDate y dto.startDate ya están en medianoche (00:00:00)
  return this.repository.save(dto);
}
```

**¿Qué hace?**
- Intercepta el método antes de ejecutar
- Busca los campos especificados (`dueDate`, `startDate`)
- Normaliza las fechas a medianoche: `date.setHours(0, 0, 0, 0)`

**Impacto:** Previene bugs como:
```typescript
// Usuario envía: "2024-01-15T14:30:00.000Z"
// Sin decorator: Se guarda tal cual
// Con decorator: Se normaliza a "2024-01-15T00:00:00.000Z"

// BENEFICIO: Comparaciones de fechas funcionan correctamente
task.dueDate === new Date('2024-01-15') // ✅ true (con decorator)
task.dueDate === new Date('2024-01-15') // ❌ false (sin decorator, por las horas)
```

---

### **3. @ValidateOwnership** - Seguridad de Acceso

```typescript
async update(
  @Param('id') id: string,
  @ValidateOwnership('studentId') ownerId: string,
  @ActiveUser() user: JwtPayload,
) {
  // ✅ Ya se validó que user.sub === task.studentId
  return this.service.update(id, dto);
}
```

**¿Qué hace?**
- Extrae el usuario autenticado del request (`user.sub`)
- Valida que el recurso pertenezca al usuario
- Lanza error si intenta acceder a recursos de otro usuario

**Impacto:** **Previene vulnerabilidades críticas de seguridad**
```typescript
// Usuario A intenta modificar tarea de Usuario B
// Sin decorator: ✅ Permite (VULNERABILIDAD)
// Con decorator: ❌ Error 403 Forbidden
```

---

### **4. @CascadeDelete** - Previene Datos Huérfanos

```typescript
@CascadeDelete(['tasks', 'alerts'])
async remove(id: string) {
  // ✅ Automáticamente elimina tasks y alerts ANTES de eliminar la materia
  return this.repository.delete(id);
}
```

**¿Qué hace?**
- Antes de eliminar la entidad, busca sus relaciones
- Elimina todas las entidades relacionadas especificadas
- Luego ejecuta el método original

**Impacto:** Previene problemas como:
```typescript
// Usuario elimina Subject ID=123
// Sin decorator:
//   - Subject eliminado
//   - 10 Tasks con subjectId=123 quedan huérfanas
//   - 5 Alerts con subjectId=123 quedan huérfanas
//   - Queries fallan con "foreign key constraint"

// Con decorator:
//   - Elimina 10 Tasks
//   - Elimina 5 Alerts
//   - Elimina Subject
//   - Base de datos consistente ✅
```

---

## 📂 **ESTRUCTURA DE ARCHIVOS**

```
backend/src/common/decorators/
├── index.ts                              # Exporta todos los decorators
├── validate-schedule-conflicts.decorator.ts  # Validación de horarios
├── transform-dates.decorator.ts          # Normalización de fechas
├── validate-ownership.decorator.ts       # Seguridad de acceso
└── cascade-delete.decorator.ts           # Eliminación en cascada
```

---

## 🔧 **IMPLEMENTACIÓN TÉCNICA**

### **Anatomía de un Method Decorator**

```typescript
export function TransformDates(dateFields: string[]) {
  return function (
    target: any,              // La clase (SubjectsService)
    propertyKey: string,      // El nombre del método ('create')
    descriptor: PropertyDescriptor, // El descriptor del método
  ) {
    const originalMethod = descriptor.value; // Guardar método original

    descriptor.value = async function (...args: any[]) {
      // ✅ CÓDIGO QUE SE EJECUTA ANTES
      args.forEach(arg => {
        if (arg && typeof arg === 'object') {
          dateFields.forEach(field => {
            if (field in arg && arg[field]) {
              const date = new Date(arg[field]);
              date.setHours(0, 0, 0, 0); // Normalizar
              arg[field] = date;
            }
          });
        }
      });

      // ✅ EJECUTAR MÉTODO ORIGINAL
      return originalMethod.apply(this, args);
    };

    return descriptor;
  };
}
```

---

## 📊 **USO EN EL CÓDIGO**

### **subjects.service.ts**

```typescript
import { ValidateScheduleConflicts } from '../common/decorators';

@Injectable()
export class SubjectsService {
  @ValidateScheduleConflicts()
  async create(dto: CreateSubjectDto, user: JwtPayload) {
    // Validación automática de conflictos
    const student = await this.studentsService.findOne(user.sub);
    const subject = this.subjectsRepository.create({ ...dto, student });
    return await this.subjectsRepository.save(subject);
  }

  @ValidateScheduleConflicts()
  async update(id: string, dto: UpdateSubjectDto) {
    // Validación automática (incluyendo el ID para excluirlo)
    const subject = await this.findOne(id);
    Object.assign(subject, dto);
    return await this.subjectsRepository.save(subject);
  }
}
```

### **tasks.service.ts**

```typescript
import { TransformDates } from '../common/decorators';

@Injectable()
export class TasksService {
  @TransformDates(['dueDate', 'startDate'])
  async create(dto: CreateTaskDto): Promise<Task> {
    // dueDate y startDate ya normalizadas automáticamente
    const subject = await this.subjectRepository.findOne({ where: { subjectId: dto.subjectId } });
    const task = new TaskBuilder(this.taskRepository)
      .fromDto(dto)
      .withSubject(subject)
      .validateBusinessRules()
      .build();
    return await this.taskRepository.save(task);
  }

  @TransformDates(['dueDate', 'startDate'])
  async update(id: string, dto: UpdateTaskDto): Promise<Task> {
    // Fechas normalizadas automáticamente
    const task = await this.findOne(id);
    const updatedTask = new TaskBuilder(this.taskRepository)
      .fromExistingTask(task)
      .mergeWith(dto)
      .validateBusinessRules()
      .build();
    return await this.taskRepository.save(updatedTask);
  }
}
```

---

## 🎯 **BENEFICIOS CLAVE**

| Beneficio | Descripción | Impacto |
|-----------|-------------|---------|
| **Seguridad** | `@ValidateOwnership` previene acceso no autorizado | 🔒 Crítico |
| **Integridad** | `@ValidateScheduleConflicts` evita horarios sobrelapados | 🛡️ Esencial |
| **Consistencia** | `@TransformDates` normaliza fechas automáticamente | 📅 Previene bugs |
| **Limpieza** | `@CascadeDelete` elimina datos relacionados | 🗑️ Previene huérfanos |
| **DRY** | No repetir validaciones en cada método | ♻️ Mantenibilidad |
| **Reutilización** | Un decorator se usa en múltiples servicios | 🔁 Escalabilidad |

---

## 🔄 **COMPARACIÓN: ANTES vs DESPUÉS**

### **ANTES (Manual)**
```typescript
// ❌ 15 líneas, propensa a errores
async create(dto: CreateSubjectDto, user: JwtPayload) {
  // Validar ownership
  if (!user || user.sub !== dto.studentId) {
    throw new ForbiddenException();
  }
  
  // Validar conflictos
  await this.checkScheduleConflicts(dto.schedule, user.sub);
  
  // Normalizar fechas
  if (dto.startDate) {
    dto.startDate = new Date(dto.startDate);
    dto.startDate.setHours(0, 0, 0, 0);
  }
  
  return this.repository.save(dto);
}
```

### **DESPUÉS (Decorators)**
```typescript
// ✅ 5 líneas, garantía de ejecución
@ValidateScheduleConflicts()
@TransformDates(['startDate'])
async create(dto: CreateSubjectDto, user: JwtPayload) {
  return this.repository.save(dto);
}
```

**Ahorro:** 67% menos código, 100% más seguro.

---

## 🚀 **CONCLUSIÓN**

Los decoradores en StudyMate **NO son "nice to have"** - son **ESENCIALES** para:

1. **@ValidateScheduleConflicts**: Previene que usuarios se inscriban en horarios conflictivos
2. **@TransformDates**: Elimina bugs sutiles de comparación de fechas
3. **@ValidateOwnership**: Protege contra vulnerabilidades de seguridad
4. **@CascadeDelete**: Mantiene la integridad referencial de la base de datos

Sin estos decoradores, el sistema es **propenso a errores críticos** que afectan la experiencia del usuario y la seguridad del sistema.

---

**Patrón implementado por:** Equipo StudyMate  
**Fecha:** Diciembre 2024  
**Categoría:** Patrón Estructural

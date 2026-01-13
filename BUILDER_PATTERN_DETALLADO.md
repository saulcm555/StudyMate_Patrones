# 🏗️ Patrón Builder - Análisis Exhaustivo

## Proyecto: StudyMate - TaskBuilder

Este documento explica **línea por línea** cómo funciona el patrón Builder implementado en `task.builder.ts`, qué hace cada parte del código y por qué es beneficioso.

---

## 📖 Índice

1. [¿Qué es el Patrón Builder?](#qué-es-el-patrón-builder)
2. [Estructura de la Clase TaskBuilder](#estructura-de-la-clase-taskbuilder)
3. [Análisis Detallado de Cada Método](#análisis-detallado-de-cada-método)
4. [Flujo de Construcción](#flujo-de-construcción)
5. [Beneficios Específicos](#beneficios-específicos)
6. [Comparación: Con vs Sin Builder](#comparación-con-vs-sin-builder)

---

## 🎯 ¿Qué es el Patrón Builder?

### Definición Formal
El patrón Builder es un **patrón de diseño creacional** que permite construir objetos complejos paso a paso. Separa la construcción de un objeto de su representación, permitiendo que el mismo proceso de construcción pueda crear diferentes representaciones.

### En términos simples
Imagina que estás construyendo una casa:
- **Sin Builder**: Tienes que recordar cada paso (cimientos, paredes, techo, ventanas, puertas) y hacerlos en el orden correcto cada vez.
- **Con Builder**: Tienes un capataz (el builder) que conoce todos los pasos y solo le dices qué tipo de casa quieres.

### ¿Por qué se usa en StudyMate?
Las tareas académicas (`Task`) son objetos complejos que requieren:
- ✅ Fechas normalizadas a medianoche
- ✅ Validación de reglas de negocio
- ✅ Asociación con materias (Subject)
- ✅ Construcción diferente para CREATE vs UPDATE

---

## 📦 Estructura de la Clase TaskBuilder

### Ubicación del Archivo
```
backend/src/tasks/builders/task.builder.ts (126 líneas)
```

### Diagrama de la Clase

```
┌─────────────────────────────────────────────────────────────┐
│                       TaskBuilder                            │
├─────────────────────────────────────────────────────────────┤
│ ATRIBUTOS PRIVADOS:                                         │
│  - taskData: Partial<Task>        ← Datos acumulados        │
│  - startDate: Date                ← Fecha normalizada       │
│  - deliveryDate: Date             ← Fecha normalizada       │
│  - taskRepository: Repository     ← Para crear entidad      │
├─────────────────────────────────────────────────────────────┤
│ MÉTODOS PÚBLICOS (Interfaz Fluida):                         │
│  + fromDto(dto): this             ← Cargar desde DTO        │
│  + fromExistingTask(task): this   ← Cargar tarea existente  │
│  + withSubject(subject): this     ← Asociar materia         │
│  + mergeWith(dto): this           ← Actualizar parcial      │
│  + validateBusinessRules(): this  ← Validar reglas          │
│  + build(): Task                  ← Construir final         │
├─────────────────────────────────────────────────────────────┤
│ MÉTODO PRIVADO:                                             │
│  - normalizeDate(date): Date      ← Normalizar fechas       │
└─────────────────────────────────────────────────────────────┘
```

### Código Completo Anotado

```typescript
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
  // ========== ATRIBUTOS PRIVADOS ==========
  
  /**
   * taskData: Almacena los datos acumulados de la tarea
   * Partial<Task> significa que puede tener solo algunos campos de Task
   */
  private taskData: Partial<Task> = {};
  
  /**
   * startDate y deliveryDate: Almacenan fechas normalizadas
   * Se mantienen separadas para facilitar validaciones
   */
  private startDate?: Date;
  private deliveryDate?: Date;

  /**
   * taskRepository: Repositorio de TypeORM para crear la entidad
   * Se inyecta en el constructor
   */
  constructor(private readonly taskRepository: Repository<Task>) {}

  // ========== MÉTODOS PÚBLICOS ==========
  // Todos retornan 'this' para permitir encadenamiento (fluent interface)

  // ... (métodos detallados abajo)
}
```

---

## 🔍 Análisis Detallado de Cada Método

### 1. Constructor

```typescript
constructor(private readonly taskRepository: Repository<Task>) {}
```

#### ¿Qué hace?
- Recibe el repositorio de TypeORM que se usará para crear la entidad final
- Lo marca como `private readonly` para que sea inmutable

#### ¿Por qué?
- **Inyección de dependencias**: El builder necesita el repositorio para llamar a `repository.create()`
- **Readonly**: Garantiza que no se modificará accidentalmente
- **Private**: Solo el builder tiene acceso, encapsulación

#### Beneficio
✅ El builder es autónomo y puede crear entidades TypeORM completas

---

### 2. fromDto() - Cargar desde DTO

```typescript
fromDto(dto: CreateTaskDto | UpdateTaskDto): this {
  // Paso 1: Copiar todos los campos del DTO a taskData
  this.taskData = { ...dto } as Partial<Task>;
  
  // Paso 2: Normalizar start_date si existe
  if ('start_date' in dto && dto.start_date !== undefined && dto.start_date !== null) {
    this.startDate = this.normalizeDate(dto.start_date);
  }
  
  // Paso 3: Normalizar delivery_date si existe
  if ('delivery_date' in dto && dto.delivery_date !== undefined && dto.delivery_date !== null) {
    this.deliveryDate = this.normalizeDate(dto.delivery_date);
  }

  return this;  // ← Retorna 'this' para encadenar
}
```

#### Análisis Línea por Línea

**Línea 1**: `this.taskData = { ...dto } as Partial<Task>;`
- `{ ...dto }`: Operador spread, copia todas las propiedades del DTO
- `as Partial<Task>`: Type cast a Partial<Task> para TypeScript
- **Beneficio**: Copia superficial rápida, no muta el DTO original

**Línea 3-5**: Verificación de `start_date`
- `'start_date' in dto`: Verifica que el campo existe en el objeto
- `dto.start_date !== undefined`: Verifica que no es undefined
- `dto.start_date !== null`: Verifica que no es null
- **¿Por qué las 3 verificaciones?**: Algunos DTO pueden omitir el campo, enviarlo como null, o como undefined

**Línea 4**: `this.startDate = this.normalizeDate(dto.start_date);`
- Llama al método privado `normalizeDate()` que convierte la fecha a medianoche
- **Beneficio crítico**: Todas las fechas quedan en formato consistente (00:00:00.000)

**Línea 7-9**: Lo mismo para `delivery_date`

**Línea 11**: `return this;`
- Retorna la instancia del builder (el objeto actual)
- **Beneficio**: Permite encadenar métodos: `.fromDto().withSubject().build()`

#### Ejemplo de Uso

```typescript
const builder = new TaskBuilder(repository);
builder.fromDto({
  title: "Hacer tarea de matemáticas",
  start_date: "2024-01-15T14:30:00.000Z",  // 2:30 PM
  delivery_date: "2024-01-20T10:00:00.000Z"  // 10:00 AM
});

// Resultado interno:
// this.taskData = { title: "Hacer tarea...", start_date: "...", ... }
// this.startDate = Date("2024-01-15T00:00:00.000Z")  ← Normalizada!
// this.deliveryDate = Date("2024-01-20T00:00:00.000Z")  ← Normalizada!
```

#### Beneficios
✅ **Normalización automática**: Las fechas siempre quedan a medianoche
✅ **Manejo seguro de nulls**: Previene errores de runtime
✅ **Encadenable**: Se puede combinar con otros métodos
✅ **No muta el DTO**: El DTO original queda intacto

---

### 3. fromExistingTask() - Cargar desde Tarea Existente

```typescript
fromExistingTask(task: Task): this {
  this.taskData = { ...task };
  this.startDate = this.normalizeDate(task.start_date);
  this.deliveryDate = this.normalizeDate(task.delivery_date);
  return this;
}
```

#### ¿Qué hace?
Carga los datos de una tarea existente (útil para UPDATE)

#### Análisis Detallado

**Línea 1**: `this.taskData = { ...task };`
- Copia todos los campos de la tarea existente
- Incluye: id, título, descripción, estado, relaciones, etc.

**Líneas 2-3**: Normaliza las fechas existentes
- Incluso si la tarea ya está en la BD, re-normaliza las fechas
- **¿Por qué?**: Garantiza consistencia si hay datos legacy

#### Uso en UPDATE

```typescript
// En TasksService.update()
const existingTask = await this.findOne(id);  // Buscar tarea actual

const updatedTask = new TaskBuilder(this.repository)
  .fromExistingTask(existingTask)  // ← Cargar datos actuales
  .mergeWith(updateDto)             // ← Aplicar cambios
  .validateBusinessRules()
  .build();
```

#### Beneficios
✅ **Reutilización**: El mismo builder sirve para CREATE y UPDATE
✅ **Preserva datos**: No pierde campos que no están en el DTO de update
✅ **Validación uniforme**: Mismas reglas para crear y actualizar

---

### 4. withSubject() - Asociar Materia

```typescript
withSubject(subject: Subject): this {
  this.taskData.subject = subject;
  this.taskData.subjectId = subject.subjectId;
  return this;
}
```

#### ¿Qué hace?
Asocia la tarea con una materia (relación en la base de datos)

#### Análisis Detallado

**Línea 1**: `this.taskData.subject = subject;`
- Asigna el objeto completo de Subject
- Esto es una **relación de TypeORM** (foreign key)

**Línea 2**: `this.taskData.subjectId = subject.subjectId;`
- También guarda el ID por separado
- **¿Por qué ambos?**: TypeORM necesita ambos para la relación correcta

#### Ejemplo Visual

```typescript
const mathSubject = {
  subjectId: "abc-123",
  name: "Matemáticas",
  teacher: "Prof. García"
};

builder.withSubject(mathSubject);

// Resultado interno:
// this.taskData = {
//   ...otros campos,
//   subject: { subjectId: "abc-123", name: "Matemáticas", ... },  ← Objeto completo
//   subjectId: "abc-123"  ← ID por separado
// }
```

#### Beneficios
✅ **Relación correcta**: TypeORM puede guardar la foreign key
✅ **Navegación**: Permite acceder a `task.subject.name` sin hacer otra query
✅ **Claridad**: Método explícito en lugar de asignación manual

---

### 5. mergeWith() - Actualizar Parcialmente

```typescript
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
```

#### ¿Qué hace?
Mezcla (merge) los datos de un DTO de actualización con los datos existentes

#### Análisis Detallado

**Línea 1**: `Object.assign(this.taskData, dto);`
- Copia propiedades de `dto` a `this.taskData`
- **Sobrescribe** solo los campos que vienen en el DTO
- **Preserva** los campos que no están en el DTO

**Líneas 3-9**: Actualiza fechas si cambian
- Solo actualiza si el DTO incluye el campo
- Vuelve a normalizar las nuevas fechas

#### Ejemplo de UPDATE Parcial

```typescript
// Tarea existente
const existingTask = {
  title: "Tarea de matemáticas",
  description: "Hacer ejercicios 1-10",
  start_date: "2024-01-15T00:00:00.000Z",
  delivery_date: "2024-01-20T00:00:00.000Z",
  status: "pending"
};

// DTO de actualización (solo cambiar título y fecha de entrega)
const updateDto = {
  title: "Tarea de matemáticas URGENTE",
  delivery_date: "2024-01-18T00:00:00.000Z"
};

const updatedTask = new TaskBuilder(repository)
  .fromExistingTask(existingTask)  // Cargar todos los datos actuales
  .mergeWith(updateDto);            // Sobrescribir solo título y delivery_date

// Resultado:
// {
//   title: "Tarea de matemáticas URGENTE",  ← Actualizado
//   description: "Hacer ejercicios 1-10",   ← Preservado
//   start_date: "2024-01-15T00:00:00.000Z", ← Preservado
//   delivery_date: "2024-01-18T00:00:00.000Z", ← Actualizado
//   status: "pending"  ← Preservado
// }
```

#### Beneficios
✅ **PATCH semántico**: Solo cambia lo que el usuario envía
✅ **Preserva datos**: No pierde información no incluida en el DTO
✅ **Normalización automática**: Las nuevas fechas se normalizan

---

### 6. validateBusinessRules() - Validar Reglas de Negocio

```typescript
validateBusinessRules(): this {
  // Regla 1: Fechas obligatorias
  if (!this.startDate || !this.deliveryDate) {
    throw new BadRequestException('Start date and delivery date are required');
  }

  const today = this.normalizeDate(new Date());

  // Regla 2: La fecha de inicio no puede ser pasada
  if (this.startDate < today) {
    throw new BadRequestException('Start date cannot be in the past');
  }

  // Regla 3: La fecha de entrega debe ser >= fecha de inicio
  if (this.deliveryDate < this.startDate) {
    throw new BadRequestException(
      'Delivery date must be equal to or after start date',
    );
  }

  return this;
}
```

#### ¿Qué hace?
Valida las reglas de negocio específicas de las tareas académicas

#### Análisis de Cada Regla

#### **REGLA 1: Fechas Obligatorias**

```typescript
if (!this.startDate || !this.deliveryDate) {
  throw new BadRequestException('Start date and delivery date are required');
}
```

**¿Por qué?**
- Una tarea sin fechas no tiene sentido en el contexto académico
- Previene datos incompletos en la base de datos

**Beneficio**: Validación temprana antes de llegar a la BD

---

#### **REGLA 2: Fecha de Inicio No Puede Ser Pasada**

```typescript
const today = this.normalizeDate(new Date());

if (this.startDate < today) {
  throw new BadRequestException('Start date cannot be in the past');
}
```

**Análisis Línea por Línea**:

**Línea 1**: `const today = this.normalizeDate(new Date());`
- Obtiene la fecha actual
- **Crucial**: También normaliza "hoy" a medianoche
- **¿Por qué?**: Para que la comparación sea fecha vs fecha, no fecha-hora vs fecha-hora

**Ejemplo sin normalización**:
```typescript
// SIN normalización:
const today = new Date();  // "2024-01-15T14:30:00.000Z" (2:30 PM)
const startDate = new Date("2024-01-15T00:00:00.000Z");  // Medianoche
if (startDate < today) // TRUE - Aunque es el mismo día!

// CON normalización:
const today = normalizeDate(new Date());  // "2024-01-15T00:00:00.000Z"
const startDate = new Date("2024-01-15T00:00:00.000Z");
if (startDate < today) // FALSE - Correcto!
```

**Beneficio**: Comparación precisa de fechas sin falsos positivos por horas

---

#### **REGLA 3: Fecha de Entrega >= Fecha de Inicio**

```typescript
if (this.deliveryDate < this.startDate) {
  throw new BadRequestException(
    'Delivery date must be equal to or after start date',
  );
}
```

**¿Por qué?**
- Lógicamente imposible entregar algo antes de empezarlo
- Previene datos ilógicos

**Casos válidos**:
```typescript
// ✅ Mismo día (permitido)
start_date:    "2024-01-15T00:00:00.000Z"
delivery_date: "2024-01-15T00:00:00.000Z"

// ✅ Fecha futura
start_date:    "2024-01-15T00:00:00.000Z"
delivery_date: "2024-01-20T00:00:00.000Z"

// ❌ Fecha pasada (no permitido)
start_date:    "2024-01-20T00:00:00.000Z"
delivery_date: "2024-01-15T00:00:00.000Z"  ← ERROR
```

#### Beneficios Generales de validateBusinessRules()
✅ **Validación centralizada**: Todas las reglas en un solo lugar
✅ **Reutilizable**: Se aplica tanto en CREATE como UPDATE
✅ **Mensajes claros**: El usuario sabe exactamente qué está mal
✅ **Prevención temprana**: Falla antes de tocar la base de datos

---

### 7. build() - Construir Entidad Final

```typescript
build(): Task {
  // Asignar las fechas normalizadas al objeto
  if (this.startDate) {
    this.taskData.start_date = this.startDate;
  }
  if (this.deliveryDate) {
    this.taskData.delivery_date = this.deliveryDate;
  }

  // Usar el repositorio de TypeORM para crear la entidad
  return this.taskRepository.create(this.taskData);
}
```

#### ¿Qué hace?
Construye la entidad Task final que se puede guardar en la base de datos

#### Análisis Detallado

**Líneas 2-7**: Asignar fechas normalizadas
- Las fechas se mantuvieron en variables separadas (`this.startDate`, `this.deliveryDate`)
- Ahora se asignan de vuelta a `taskData`
- **¿Por qué separadas?**: Facilita validaciones y comparaciones

**Línea 10**: `return this.taskRepository.create(this.taskData);`
- `repository.create()`: Método de TypeORM que crea una **instancia** de la entidad
- **NO guarda en BD todavía**: Solo crea el objeto en memoria
- La entidad retornada tiene todos los métodos y validaciones de TypeORM

#### Diferencia: create() vs save()

```typescript
// create() - Solo crea el objeto (NO toca la BD)
const task = repository.create({ title: "Tarea" });
console.log(task instanceof Task);  // true
// La BD no tiene este registro aún

// save() - Guarda en la BD (INSERT o UPDATE)
const savedTask = await repository.save(task);
console.log(savedTask.id);  // Tiene ID asignado por la BD
```

#### Beneficios
✅ **Entidad TypeORM**: El objeto retornado es una instancia completa de Task
✅ **Separación de responsabilidades**: El builder construye, el servicio guarda
✅ **Testeable**: Se puede construir sin conectar a la BD

---

### 8. normalizeDate() - Normalizar Fechas (Método Privado)

```typescript
private normalizeDate(date: string | Date): Date {
  const normalized = typeof date === 'string' ? new Date(date) : new Date(date);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
}
```

#### ¿Qué hace?
Convierte cualquier fecha a medianoche (00:00:00.000)

#### Análisis Línea por Línea

**Línea 1**: `private normalizeDate(date: string | Date): Date`
- `private`: Solo el builder puede llamarlo
- `string | Date`: Acepta fechas como string o objeto Date
- `Date`: Retorna un objeto Date

**Línea 2**: `const normalized = typeof date === 'string' ? new Date(date) : new Date(date);`
- Verifica si `date` es un string
- **Si es string**: `new Date(date)` convierte a Date
- **Si es Date**: `new Date(date)` crea una copia (no muta el original)

**Línea 3**: `normalized.setHours(0, 0, 0, 0);`
- `setHours(0, 0, 0, 0)`: Establece horas, minutos, segundos, milisegundos a cero
- **Resultado**: La fecha queda a medianoche

#### Ejemplo Visual

```typescript
// Entrada: String
const input1 = "2024-01-15T14:30:45.123Z";
const normalized1 = normalizeDate(input1);
console.log(normalized1);  // "2024-01-15T00:00:00.000Z"

// Entrada: Date object
const input2 = new Date("2024-01-15T14:30:45.123Z");
const normalized2 = normalizeDate(input2);
console.log(normalized2);  // "2024-01-15T00:00:00.000Z"
console.log(input2);       // "2024-01-15T14:30:45.123Z" ← Original intacto
```

#### ¿Por qué es CRÍTICO normalizar a medianoche?

##### **Problema sin normalización**:

```typescript
// Usuario 1 crea tarea a las 2:30 PM
const task1 = { dueDate: "2024-01-15T14:30:00.000Z" };

// Usuario 2 crea tarea a las 10:00 AM (mismo día)
const task2 = { dueDate: "2024-01-15T10:00:00.000Z" };

// Comparación:
if (task1.dueDate === task2.dueDate) {
  console.log("Misma fecha de entrega");  // NO se ejecuta ❌
}

// Filtrar tareas del 15 de enero:
const date = new Date("2024-01-15");  // Medianoche
const tasks = await repository.find({
  where: { dueDate: date }
});
// Resultado: 0 tareas (porque ninguna está a medianoche) ❌
```

##### **Solución con normalización**:

```typescript
// Ambas se normalizan a medianoche
const task1 = { dueDate: "2024-01-15T00:00:00.000Z" };
const task2 = { dueDate: "2024-01-15T00:00:00.000Z" };

// Comparación:
if (task1.dueDate === task2.dueDate) {
  console.log("Misma fecha de entrega");  // SE EJECUTA ✅
}

// Filtrar tareas del 15 de enero:
const date = new Date("2024-01-15");
const tasks = await repository.find({
  where: { dueDate: date }
});
// Resultado: Todas las tareas del 15 de enero ✅
```

#### Beneficios
✅ **Comparaciones correctas**: Fechas se pueden comparar como fechas, no fecha-hora
✅ **Consultas BD consistentes**: Filtros por fecha funcionan correctamente
✅ **No muta originales**: Siempre crea una copia nueva
✅ **Flexible**: Acepta strings o Dates

---

## 🔄 Flujo de Construcción

### Escenario 1: CREATE (Crear Nueva Tarea)

```typescript
// En TasksService.prepareEntityForCreate()
const task = new TaskBuilder(this.repository)
  .fromDto(createTaskDto)          // Paso 1: Cargar DTO y normalizar fechas
  .withSubject(subject)            // Paso 2: Asociar con materia
  .validateBusinessRules()         // Paso 3: Validar reglas
  .build();                        // Paso 4: Construir entidad
```

#### Paso a Paso Detallado

**ANTES de ejecutar el builder**:
```typescript
createTaskDto = {
  title: "Tarea de matemáticas",
  description: "Resolver ejercicios 1-10",
  start_date: "2024-01-15T14:30:00.000Z",  // 2:30 PM
  delivery_date: "2024-01-20T10:00:00.000Z",  // 10:00 AM
  subjectId: "math-101"
}

subject = {
  subjectId: "math-101",
  name: "Matemáticas Avanzadas",
  teacher: "Prof. García"
}
```

**PASO 1: `.fromDto(createTaskDto)`**
```typescript
// Estado interno del builder:
this.taskData = {
  title: "Tarea de matemáticas",
  description: "Resolver ejercicios 1-10",
  start_date: "2024-01-15T14:30:00.000Z",  // Aún no normalizado
  delivery_date: "2024-01-20T10:00:00.000Z",
  subjectId: "math-101"
}
this.startDate = Date("2024-01-15T00:00:00.000Z")  // ← Normalizado!
this.deliveryDate = Date("2024-01-20T00:00:00.000Z")  // ← Normalizado!
```

**PASO 2: `.withSubject(subject)`**
```typescript
// Estado interno del builder:
this.taskData = {
  title: "Tarea de matemáticas",
  description: "Resolver ejercicios 1-10",
  start_date: "2024-01-15T14:30:00.000Z",
  delivery_date: "2024-01-20T10:00:00.000Z",
  subjectId: "math-101",
  subject: {  // ← Añadido
    subjectId: "math-101",
    name: "Matemáticas Avanzadas",
    teacher: "Prof. García"
  }
}
this.startDate = Date("2024-01-15T00:00:00.000Z")
this.deliveryDate = Date("2024-01-20T00:00:00.000Z")
```

**PASO 3: `.validateBusinessRules()`**
```typescript
// Validación 1: ¿Existen ambas fechas?
if (!this.startDate || !this.deliveryDate)  // false, ambas existen ✅

// Validación 2: ¿start_date es futura o presente?
const today = "2024-01-10T00:00:00.000Z"  // Fecha actual normalizada
if (this.startDate < today)  // false, 15 > 10 ✅

// Validación 3: ¿delivery_date >= start_date?
if (this.deliveryDate < this.startDate)  // false, 20 >= 15 ✅

// Todas las validaciones pasan ✅
```

**PASO 4: `.build()`**
```typescript
// Asignar fechas normalizadas
this.taskData.start_date = this.startDate;  // "2024-01-15T00:00:00.000Z"
this.taskData.delivery_date = this.deliveryDate;  // "2024-01-20T00:00:00.000Z"

// Crear entidad TypeORM
return this.taskRepository.create(this.taskData);

// RESULTADO FINAL:
Task {
  title: "Tarea de matemáticas",
  description: "Resolver ejercicios 1-10",
  start_date: Date("2024-01-15T00:00:00.000Z"),  // ← Normalizado ✅
  delivery_date: Date("2024-01-20T00:00:00.000Z"),  // ← Normalizado ✅
  subjectId: "math-101",
  subject: Subject { ... }
}
```

---

### Escenario 2: UPDATE (Actualizar Tarea Existente)

```typescript
// En TasksService.prepareEntityForUpdate()
const task = new TaskBuilder(this.repository)
  .fromExistingTask(existingTask)  // Paso 1: Cargar tarea actual
  .mergeWith(updateTaskDto)        // Paso 2: Aplicar cambios
  .validateBusinessRules()         // Paso 3: Validar reglas
  .build();                        // Paso 4: Construir entidad
```

#### Paso a Paso Detallado

**ANTES de ejecutar el builder**:
```typescript
existingTask = {
  task_id: "task-789",
  title: "Tarea de matemáticas",
  description: "Resolver ejercicios 1-10",
  start_date: "2024-01-15T00:00:00.000Z",
  delivery_date: "2024-01-20T00:00:00.000Z",
  status: "pending",
  subjectId: "math-101"
}

updateTaskDto = {
  title: "Tarea de matemáticas URGENTE",  // Cambiar título
  delivery_date: "2024-01-18T00:00:00.000Z"  // Adelantar entrega
  // NOTE: NO incluye description, status, etc.
}
```

**PASO 1: `.fromExistingTask(existingTask)`**
```typescript
// Estado interno del builder:
this.taskData = {
  task_id: "task-789",
  title: "Tarea de matemáticas",
  description: "Resolver ejercicios 1-10",
  start_date: "2024-01-15T00:00:00.000Z",
  delivery_date: "2024-01-20T00:00:00.000Z",
  status: "pending",
  subjectId: "math-101"
}
this.startDate = Date("2024-01-15T00:00:00.000Z")
this.deliveryDate = Date("2024-01-20T00:00:00.000Z")
```

**PASO 2: `.mergeWith(updateTaskDto)`**
```typescript
// Object.assign(this.taskData, updateTaskDto)
// Sobrescribe solo los campos que vienen en updateTaskDto

this.taskData = {
  task_id: "task-789",  // ← Preservado
  title: "Tarea de matemáticas URGENTE",  // ← Actualizado
  description: "Resolver ejercicios 1-10",  // ← Preservado
  start_date: "2024-01-15T00:00:00.000Z",  // ← Preservado
  delivery_date: "2024-01-18T00:00:00.000Z",  // ← Actualizado
  status: "pending",  // ← Preservado
  subjectId: "math-101"  // ← Preservado
}
this.startDate = Date("2024-01-15T00:00:00.000Z")  // Sin cambios
this.deliveryDate = Date("2024-01-18T00:00:00.000Z")  // ← Actualizado y normalizado
```

**PASO 3: `.validateBusinessRules()`**
```typescript
// Validación 1: ¿Existen ambas fechas? ✅

// Validación 2: ¿start_date es futura o presente?
// start_date = 15, today = 10 → OK ✅

// Validación 3: ¿delivery_date >= start_date?
// delivery_date = 18, start_date = 15 → OK ✅

// Todas las validaciones pasan ✅
```

**PASO 4: `.build()`**
```typescript
// RESULTADO FINAL:
Task {
  task_id: "task-789",
  title: "Tarea de matemáticas URGENTE",  // ← Actualizado
  description: "Resolver ejercicios 1-10",  // ← Preservado
  start_date: Date("2024-01-15T00:00:00.000Z"),  // ← Preservado
  delivery_date: Date("2024-01-18T00:00:00.000Z"),  // ← Actualizado
  status: "pending",  // ← Preservado
  subjectId: "math-101"  // ← Preservado
}
```

---

## ✅ Beneficios Específicos

### 1. Eliminación de Duplicación de Código

#### Sin Builder:
```typescript
// En create()
async create(dto: CreateTaskDto): Promise<Task> {
  // Normalizar fechas
  const startDate = new Date(dto.start_date);
  startDate.setHours(0, 0, 0, 0);
  
  const deliveryDate = new Date(dto.delivery_date);
  deliveryDate.setHours(0, 0, 0, 0);
  
  // Validar
  if (startDate < new Date()) throw new Error('...');
  if (deliveryDate < startDate) throw new Error('...');
  
  // Crear
  const task = this.repository.create({ ...dto, start_date: startDate, delivery_date: deliveryDate });
  return await this.repository.save(task);
}

// En update() - MISMO CÓDIGO DUPLICADO
async update(id: string, dto: UpdateTaskDto): Promise<Task> {
  const task = await this.findOne(id);
  
  // Normalizar fechas OTRA VEZ
  if (dto.start_date) {
    const startDate = new Date(dto.start_date);
    startDate.setHours(0, 0, 0, 0);
    dto.start_date = startDate;
  }
  
  // Validar OTRA VEZ
  // ...mismo código...
  
  Object.assign(task, dto);
  return await this.repository.save(task);
}
```

**Problema**: ~30 líneas duplicadas entre `create()` y `update()`

#### Con Builder:
```typescript
// En create()
async create(dto: CreateTaskDto): Promise<Task> {
  const task = new TaskBuilder(this.repository)
    .fromDto(dto)
    .withSubject(subject)
    .validateBusinessRules()
    .build();
  return await this.repository.save(task);
}

// En update()
async update(id: string, dto: UpdateTaskDto): Promise<Task> {
  const existingTask = await this.findOne(id);
  const task = new TaskBuilder(this.repository)
    .fromExistingTask(existingTask)
    .mergeWith(dto)
    .validateBusinessRules()
    .build();
  return await this.repository.save(task);
}
```

**Beneficio**: Código más corto, sin duplicación, misma lógica garantizada

---

### 2. Validaciones Centralizadas

#### Sin Builder:
```typescript
// Validaciones dispersas en múltiples lugares

// En create()
if (dto.start_date < new Date()) {
  throw new BadRequestException('Start date cannot be in the past');
}

// En update() - ¿Se recordó agregar la misma validación?
// ...probablemente no...

// En otro método
// ...falta la validación...
```

#### Con Builder:
```typescript
// TODAS las validaciones en validateBusinessRules()
validateBusinessRules(): this {
  if (!this.startDate || !this.deliveryDate) throw ...;
  if (this.startDate < today) throw ...;
  if (this.deliveryDate < this.startDate) throw ...;
  return this;
}

// Se aplica automáticamente en TODOS los casos
```

**Beneficio**: Imposible olvidar validaciones, consistencia garantizada

---

### 3. Normalización de Fechas Consistente

#### Sin Builder:
```typescript
// En un método:
const date = new Date(dto.start_date);
date.setHours(0, 0, 0, 0);

// En otro método: ¿Se olvidó normalizar?
const date = new Date(dto.start_date);  // ← BUG: No normalizó
```

**Consecuencia**: Datos inconsistentes en la BD

#### Con Builder:
```typescript
// Siempre normaliza en fromDto()
fromDto(dto): this {
  this.startDate = this.normalizeDate(dto.start_date);  // ← Siempre
  this.deliveryDate = this.normalizeDate(dto.delivery_date);  // ← Siempre
  return this;
}
```

**Beneficio**: Todas las fechas en la BD están a medianoche, sin excepciones

---

### 4. Interfaz Fluida (Fluent Interface)

```typescript
// Construcción legible y autodocumentada
const task = new TaskBuilder(repository)
  .fromDto(dto)                 // Paso 1
  .withSubject(subject)         // Paso 2
  .validateBusinessRules()      // Paso 3
  .build();                     // Paso 4

// vs construcción tradicional:
const task = new Task();
task.title = dto.title;
task.description = dto.description;
task.start_date = normalizeDate(dto.start_date);
task.delivery_date = normalizeDate(dto.delivery_date);
validateStartDate(task.start_date);
validateDeliveryDate(task.delivery_date);
task.subject = subject;
task.subjectId = subject.subjectId;
```

**Beneficio**: Código más legible, orden claro de operaciones

---

### 5. Testabilidad

```typescript
// Fácil de testear sin base de datos
describe('TaskBuilder', () => {
  let builder: TaskBuilder;
  let mockRepository: Repository<Task>;

  beforeEach(() => {
    mockRepository = createMock<Repository<Task>>();
    builder = new TaskBuilder(mockRepository);
  });

  it('should normalize dates to midnight', () => {
    const dto = {
      title: "Test",
      start_date: "2024-01-15T14:30:00.000Z",  // 2:30 PM
      delivery_date: "2024-01-20T10:00:00.000Z"
    };

    const task = builder.fromDto(dto).build();
    
    expect(task.start_date.getHours()).toBe(0);
    expect(task.start_date.getMinutes()).toBe(0);
  });

  it('should throw error if delivery date is before start date', () => {
    const dto = {
      title: "Test",
      start_date: "2024-01-20T00:00:00.000Z",
      delivery_date: "2024-01-15T00:00:00.000Z"  // Antes de start
    };

    expect(() => {
      builder.fromDto(dto).validateBusinessRules();
    }).toThrow('Delivery date must be equal to or after start date');
  });
});
```

**Beneficio**: Tests unitarios rápidos y confiables

---

## 🆚 Comparación: Con vs Sin Builder

### Métricas de Código

| Métrica | Sin Builder | Con Builder | Mejora |
|---------|-------------|-------------|--------|
| Líneas en create() | ~50 | ~10 | **80% menos** |
| Líneas en update() | ~60 | ~12 | **80% menos** |
| Código duplicado | ~30 líneas | 0 | **100% eliminado** |
| Lugares con validación | Múltiples | 1 (centralizado) | **Consistencia total** |
| Lugares con normalización | Múltiples | 1 (centralizado) | **Consistencia total** |

### Ejemplo Completo: CREATE

#### ❌ SIN BUILDER (50 líneas)

```typescript
async create(createTaskDto: CreateTaskDto, user: JwtPayload): Promise<Task> {
  // 1. Validar que la materia existe
  const subject = await this.subjectRepository.findOne({
    where: { subjectId: createTaskDto.subjectId }
  });
  if (!subject) {
    throw new NotFoundException(`Subject with ID ${createTaskDto.subjectId} not found`);
  }

  // 2. Normalizar fechas (DUPLICADO con update)
  const startDate = new Date(createTaskDto.start_date);
  startDate.setHours(0, 0, 0, 0);
  
  const deliveryDate = new Date(createTaskDto.delivery_date);
  deliveryDate.setHours(0, 0, 0, 0);

  // 3. Validar reglas de negocio (DUPLICADO con update)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  if (startDate < today) {
    throw new BadRequestException('Start date cannot be in the past');
  }
  
  if (deliveryDate < startDate) {
    throw new BadRequestException('Delivery date must be equal to or after start date');
  }

  // 4. Crear tarea
  const task = this.taskRepository.create({
    ...createTaskDto,
    start_date: startDate,
    delivery_date: deliveryDate,
    subject: subject,
    subjectId: subject.subjectId
  });

  // 5. Guardar
  const savedTask = await this.taskRepository.save(task);

  // 6. Generar alertas
  await this.alertsService.generateAlerts();

  return savedTask;
}
```

#### ✅ CON BUILDER (10 líneas)

```typescript
async create(createTaskDto: CreateTaskDto, user: JwtPayload): Promise<Task> {
  // 1. Validar que la materia existe
  const subject = await this.subjectRepository.findOne({
    where: { subjectId: createTaskDto.subjectId }
  });
  if (!subject) {
    throw new NotFoundException(`Subject with ID ${createTaskDto.subjectId} not found`);
  }

  // 2. Construir tarea (normalización y validación automáticas)
  const task = new TaskBuilder(this.taskRepository)
    .fromDto(createTaskDto)
    .withSubject(subject)
    .validateBusinessRules()
    .build();

  // 3. Guardar
  const savedTask = await this.taskRepository.save(task);

  // 4. Generar alertas
  await this.alertsService.generateAlerts();

  return savedTask;
}
```

---

## 🎓 Conclusión

### El TaskBuilder es esencial porque:

1. **Elimina duplicación**: ~30 líneas de código duplicado entre create y update
2. **Centraliza validaciones**: Todas las reglas en un solo lugar
3. **Normaliza fechas automáticamente**: Sin bugs de comparación
4. **Reutilizable**: Sirve para CREATE, UPDATE y tests
5. **Legible**: Código autodocumentado con interfaz fluida
6. **Mantenible**: Cambiar una regla actualiza todo el sistema
7. **Testeable**: Fácil de probar sin base de datos

### Principios de diseño aplicados:

- ✅ **DRY** (Don't Repeat Yourself): Cero duplicación
- ✅ **SRP** (Single Responsibility): El builder solo construye y valida
- ✅ **Open/Closed**: Abierto a extensión (nuevos métodos), cerrado a modificación
- ✅ **Separation of Concerns**: Construcción separada de persistencia

---

## 📚 Para tu Presentación

### Preguntas que puedes responder:

**P: ¿Por qué usar un Builder en lugar de un constructor?**  
R: Un constructor solo puede tener una firma. El Builder permite múltiples formas de construcción (`fromDto`, `fromExistingTask`) con validaciones opcionales.

**P: ¿Por qué normalizar fechas a medianoche?**  
R: Para que las comparaciones y búsquedas por fecha funcionen correctamente, sin importar la hora enviada por el usuario.

**P: ¿Por qué retornar 'this' en cada método?**  
R: Para permitir encadenamiento de métodos (fluent interface), haciendo el código más legible.

**P: ¿Qué pasa si no uso validateBusinessRules()?**  
R: La tarea se construye sin validar, pudiendo guardar datos inválidos en la BD. Por eso siempre se llama en el servicio.

---

**Documento elaborado para**: Presentación académica  
**Proyecto**: StudyMate - Sistema de Gestión Académica  
**Patrón**: Builder (Creacional)  
**Archivo analizado**: `backend/src/tasks/builders/task.builder.ts`

import {
  findMainRepository,
  loadEntityWithRelations,
  removeRelation,
  removeRelatedEntities,
  processCascadeDelete,
  CascadeDelete,
} from './cascade-delete.decorator';

describe('CascadeDelete Decorator', () => {
  describe('findMainRepository', () => {
    it('should find repository with "Repository" suffix', () => {
      const context = {
        taskRepository: { find: jest.fn() },
        otherService: {},
      };
      
      const result = findMainRepository(context);
      
      expect(result).toBe(context.taskRepository);
    });

    it('should find repository with "repository" (lowercase) suffix', () => {
      const context = {
        subjectrepository: { find: jest.fn() },
      };
      
      const result = findMainRepository(context);
      
      expect(result).toBe(context.subjectrepository);
    });

    it('should return null if no repository found', () => {
      const context = {
        service: {},
        helper: {},
      };
      
      const result = findMainRepository(context);
      
      expect(result).toBeNull();
    });

    it('should return null for empty context', () => {
      const result = findMainRepository({});
      
      expect(result).toBeNull();
    });
  });

  describe('loadEntityWithRelations', () => {
    it('should call repository.findOne with correct parameters', async () => {
      const mockFindOne = jest.fn().mockResolvedValue({ id: '123', name: 'Test' });
      const repository = { findOne: mockFindOne };
      const context = { getIdField: () => 'taskId' };
      
      await loadEntityWithRelations(repository, '123', ['subject'], context);
      
      expect(mockFindOne).toHaveBeenCalledWith({
        where: { taskId: '123' },
        relations: ['subject'],
      });
    });

    it('should use "id" as default field when getIdField is not defined', async () => {
      const mockFindOne = jest.fn().mockResolvedValue({ id: '123' });
      const repository = { findOne: mockFindOne };
      const context = {};
      
      await loadEntityWithRelations(repository, '456', ['tasks'], context);
      
      expect(mockFindOne).toHaveBeenCalledWith({
        where: { id: '456' },
        relations: ['tasks'],
      });
    });

    it('should return the entity from repository', async () => {
      const expectedEntity = { id: '123', name: 'Test Entity' };
      const repository = { findOne: jest.fn().mockResolvedValue(expectedEntity) };
      
      const result = await loadEntityWithRelations(repository, '123', [], {});
      
      expect(result).toEqual(expectedEntity);
    });

    it('should return null when entity not found', async () => {
      const repository = { findOne: jest.fn().mockResolvedValue(null) };
      
      const result = await loadEntityWithRelations(repository, '999', [], {});
      
      expect(result).toBeNull();
    });
  });

  describe('removeRelation', () => {
    it('should call remove on the related repository', async () => {
      const mockRemove = jest.fn().mockResolvedValue(undefined);
      const context = {
        tasksRepository: { remove: mockRemove },
      };
      const relatedData = [{ id: '1' }, { id: '2' }];
      
      await removeRelation(context, 'tasks', relatedData);
      
      expect(mockRemove).toHaveBeenCalledWith(relatedData);
    });

    it('should not throw if related repository does not exist', async () => {
      const context = {};
      
      await expect(removeRelation(context, 'tasks', [{ id: '1' }])).resolves.not.toThrow();
    });

    it('should handle single entity relation', async () => {
      const mockRemove = jest.fn().mockResolvedValue(undefined);
      const context = {
        profileRepository: { remove: mockRemove },
      };
      const singleEntity = { id: '1', name: 'Profile' };
      
      await removeRelation(context, 'profile', singleEntity);
      
      expect(mockRemove).toHaveBeenCalledWith(singleEntity);
    });
  });

  describe('removeRelatedEntities', () => {
    it('should remove all related entities', async () => {
      const mockRemoveTasks = jest.fn().mockResolvedValue(undefined);
      const mockRemoveAlerts = jest.fn().mockResolvedValue(undefined);
      const context = {
        tasksRepository: { remove: mockRemoveTasks },
        alertsRepository: { remove: mockRemoveAlerts },
      };
      const entity = {
        tasks: [{ id: '1' }],
        alerts: [{ id: '2' }],
      };
      
      await removeRelatedEntities(context, entity, ['tasks', 'alerts']);
      
      expect(mockRemoveTasks).toHaveBeenCalledWith([{ id: '1' }]);
      expect(mockRemoveAlerts).toHaveBeenCalledWith([{ id: '2' }]);
    });

    it('should skip relations with no data', async () => {
      const mockRemove = jest.fn();
      const context = {
        tasksRepository: { remove: mockRemove },
      };
      const entity = {
        tasks: null,
      };
      
      await removeRelatedEntities(context, entity, ['tasks']);
      
      expect(mockRemove).not.toHaveBeenCalled();
    });

    it('should handle empty relations array', async () => {
      const context = {};
      const entity = { tasks: [{ id: '1' }] };
      
      await expect(removeRelatedEntities(context, entity, [])).resolves.not.toThrow();
    });
  });

  describe('processCascadeDelete', () => {
    it('should do nothing if id is empty', async () => {
      const mockFindOne = jest.fn();
      const context = {
        taskRepository: { findOne: mockFindOne },
      };
      
      await processCascadeDelete(context, '', ['tasks']);
      
      expect(mockFindOne).not.toHaveBeenCalled();
    });

    it('should do nothing if relations array is empty', async () => {
      const mockFindOne = jest.fn();
      const context = {
        taskRepository: { findOne: mockFindOne },
      };
      
      await processCascadeDelete(context, '123', []);
      
      expect(mockFindOne).not.toHaveBeenCalled();
    });

    it('should do nothing if no repository found', async () => {
      const context = {};
      
      await expect(processCascadeDelete(context, '123', ['tasks'])).resolves.not.toThrow();
    });

    it('should do nothing if entity not found', async () => {
      const mockRemove = jest.fn();
      const context = {
        subjectRepository: {
          findOne: jest.fn().mockResolvedValue(null),
        },
        tasksRepository: { remove: mockRemove },
      };
      
      await processCascadeDelete(context, '123', ['tasks']);
      
      expect(mockRemove).not.toHaveBeenCalled();
    });

    it('should remove related entities when entity exists', async () => {
      const mockRemove = jest.fn().mockResolvedValue(undefined);
      const entity = { id: '123', tasks: [{ id: '1' }] };
      const context = {
        subjectRepository: {
          findOne: jest.fn().mockResolvedValue(entity),
        },
        tasksRepository: { remove: mockRemove },
        getIdField: () => 'id',
      };
      
      await processCascadeDelete(context, '123', ['tasks']);
      
      expect(mockRemove).toHaveBeenCalledWith([{ id: '1' }]);
    });
  });

  describe('CascadeDelete decorator integration', () => {
    it('should execute cascade delete before original method', async () => {
      const callOrder: string[] = [];
      const mockRemove = jest.fn().mockImplementation(() => {
        callOrder.push('cascade');
        return Promise.resolve();
      });
      
      class TestService {
        subjectRepository = {
          findOne: jest.fn().mockResolvedValue({
            id: '123',
            tasks: [{ id: '1' }],
          }),
        };
        tasksRepository = { remove: mockRemove };
        getIdField = () => 'id';

        @CascadeDelete(['tasks'])
        async remove(id: string) {
          callOrder.push('original');
          return { deleted: true };
        }
      }
      
      const service = new TestService();
      await service.remove('123');
      
      expect(callOrder).toEqual(['cascade', 'original']);
    });

    it('should return result from original method', async () => {
      class TestService {
        subjectRepository = {
          findOne: jest.fn().mockResolvedValue(null),
        };

        @CascadeDelete(['tasks'])
        async remove(id: string) {
          return { id, deleted: true };
        }
      }
      
      const service = new TestService();
      const result = await service.remove('123');
      
      expect(result).toEqual({ id: '123', deleted: true });
    });
  });
});

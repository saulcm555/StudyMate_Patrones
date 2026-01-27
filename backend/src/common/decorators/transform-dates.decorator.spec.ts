import {
  normalizeToMidnight,
  transformDateFieldsInObject,
  processArguments,
  TransformDates,
} from './transform-dates.decorator';

describe('TransformDates Decorator', () => {
  describe('normalizeToMidnight', () => {
    it('should normalize a date to midnight (00:00:00.000)', () => {
      const input = new Date('2024-01-15T14:30:45.123Z');
      const result = normalizeToMidnight(input);
      
      expect(result.getHours()).toBe(0);
      expect(result.getMinutes()).toBe(0);
      expect(result.getSeconds()).toBe(0);
      expect(result.getMilliseconds()).toBe(0);
    });

    it('should handle string date input', () => {
      const result = normalizeToMidnight('2024-06-20T18:45:30.000Z');
      
      expect(result.getHours()).toBe(0);
      expect(result.getMinutes()).toBe(0);
      expect(result.getSeconds()).toBe(0);
    });

    it('should handle timestamp input', () => {
      const timestamp = Date.now();
      const result = normalizeToMidnight(timestamp);
      
      expect(result.getHours()).toBe(0);
      expect(result.getMinutes()).toBe(0);
    });
  });

  describe('transformDateFieldsInObject', () => {
    it('should transform specified date fields to midnight', () => {
      const obj = {
        dueDate: new Date('2024-01-15T14:30:00.000Z'),
        startDate: new Date('2024-01-10T09:00:00.000Z'),
        name: 'Test Task',
      };
      
      transformDateFieldsInObject(obj, ['dueDate', 'startDate']);
      
      expect(obj.dueDate.getHours()).toBe(0);
      expect(obj.dueDate.getMinutes()).toBe(0);
      expect(obj.startDate.getHours()).toBe(0);
      expect(obj.startDate.getMinutes()).toBe(0);
    });

    it('should not modify non-date fields', () => {
      const obj = {
        name: 'Test Task',
        dueDate: new Date('2024-01-15T14:30:00.000Z'),
      };
      
      transformDateFieldsInObject(obj, ['dueDate']);
      
      expect(obj.name).toBe('Test Task');
    });

    it('should handle null or undefined objects gracefully', () => {
      expect(() => transformDateFieldsInObject(null, ['dueDate'])).not.toThrow();
      expect(() => transformDateFieldsInObject(undefined, ['dueDate'])).not.toThrow();
    });

    it('should handle non-object values gracefully', () => {
      expect(() => transformDateFieldsInObject('string', ['dueDate'])).not.toThrow();
      expect(() => transformDateFieldsInObject(123, ['dueDate'])).not.toThrow();
    });

    it('should skip fields that do not exist in object', () => {
      const obj = { name: 'Test' };
      
      expect(() => transformDateFieldsInObject(obj, ['dueDate'])).not.toThrow();
      expect(obj).toEqual({ name: 'Test' });
    });

    it('should skip fields with falsy values', () => {
      const obj = { dueDate: null, startDate: undefined };
      
      transformDateFieldsInObject(obj, ['dueDate', 'startDate']);
      
      expect(obj.dueDate).toBeNull();
      expect(obj.startDate).toBeUndefined();
    });
  });

  describe('processArguments', () => {
    it('should transform date fields in all arguments', () => {
      const args = [
        { dueDate: new Date('2024-01-15T14:30:00.000Z') },
        { startDate: new Date('2024-01-10T09:00:00.000Z') },
      ];
      
      processArguments(args, ['dueDate', 'startDate']);
      
      expect(args[0].dueDate.getHours()).toBe(0);
      expect(args[1].startDate.getHours()).toBe(0);
    });

    it('should handle empty array of arguments', () => {
      expect(() => processArguments([], ['dueDate'])).not.toThrow();
    });

    it('should handle mixed argument types', () => {
      const args = [
        { dueDate: new Date('2024-01-15T14:30:00.000Z') },
        null,
        'string',
        123,
      ];
      
      expect(() => processArguments(args, ['dueDate'])).not.toThrow();
    });
  });

  describe('TransformDates decorator integration', () => {
    it('should transform dates before calling the original method', async () => {
      const mockMethod = jest.fn().mockResolvedValue('result');
      
      class TestService {
        @TransformDates(['dueDate'])
        async create(dto: any) {
          return mockMethod(dto);
        }
      }
      
      const service = new TestService();
      const dto = { dueDate: new Date('2024-01-15T14:30:00.000Z'), name: 'Test' };
      
      await service.create(dto);
      
      expect(mockMethod).toHaveBeenCalled();
      const calledWith = mockMethod.mock.calls[0][0];
      expect(calledWith.dueDate.getHours()).toBe(0);
      expect(calledWith.name).toBe('Test');
    });

    it('should return the result of the original method', async () => {
      class TestService {
        @TransformDates(['dueDate'])
        async create(dto: any) {
          return { id: '123', ...dto };
        }
      }
      
      const service = new TestService();
      const result = await service.create({ dueDate: new Date(), name: 'Test' });
      
      expect(result.id).toBe('123');
    });
  });
});

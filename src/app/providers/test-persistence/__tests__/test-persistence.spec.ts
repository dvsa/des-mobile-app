import { TestBed } from '@angular/core/testing';
import { StoreModule } from '@ngrx/store';
import { LogHelperMock } from '@providers/logs/__mocks__/logs-helper.mock';
import { LogHelper } from '@providers/logs/logs-helper';
import { DateTime } from '@shared/helpers/date-time';
import { TestStatus } from '@store/tests/test-status/test-status.model';
import { TestsModel } from '@store/tests/tests.model';
import { type Mock as Spy, beforeEach, describe, expect, it, vi } from 'vitest';
import { unitTestErrorCause } from '../../../../test-setup.vitest';
import { AppConfigProviderMock } from '../../app-config/__mocks__/app-config.mock';
import { AppConfigProvider } from '../../app-config/app-config';
import { DataStoreProviderMock } from '../../data-store/__mocks__/data-store.mock';
import { DataStoreProvider, LocalStorageKey } from '../../data-store/data-store';
import { TestPersistenceProvider } from '../test-persistence';

describe('TestPersistenceProvider', () => {
  let testPersistenceProvider: TestPersistenceProvider;
  let dataStoreProvider: DataStoreProvider;
  let testState: TestsModel;
  const todaysDate = new DateTime().format('YYYY-MM-DDTHH:mm:ss');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        TestPersistenceProvider,
        {
          provide: DataStoreProvider,
          useClass: DataStoreProviderMock,
        },
        {
          provide: AppConfigProvider,
          useClass: AppConfigProviderMock,
        },
        {
          provide: LogHelper,
          useClass: LogHelperMock,
        },
      ],
      imports: [
        StoreModule.forRoot({
          tests: () => testState,
        }),
      ],
    });

    testState = {
      currentTest: { slotId: '23456789' },
      startedTests: {
        12345678: {
          rekey: false,
          changeMarker: false,
          examinerBooked: 1,
          examinerConducted: 1,
          examinerKeyed: 1,
          version: '0.0.1',
          category: 'B',
          activityCode: '1',
          journalData: {
            examiner: {
              staffNumber: '12345',
            },
            candidate: {},
            testCentre: {
              centreId: 12345,
              costCode: '12345',
            },
            testSlotAttributes: {
              slotId: 1,
              welshTest: true,
              specialNeeds: true,
              extendedTest: true,
              vehicleTypeCode: '12345',
              start: '2019-01-05T18:20:58',
            },
            applicationReference: {
              applicationId: 1,
              bookingSequence: 1,
              checkDigit: 1,
            },
          },
        },
        23456789: {
          rekey: false,
          changeMarker: false,
          examinerBooked: 1,
          examinerConducted: 1,
          examinerKeyed: 1,
          version: '0.0.1',
          category: 'B',
          activityCode: '1',
          journalData: {
            examiner: {
              staffNumber: '12345',
            },
            candidate: {},
            testCentre: {
              centreId: 12345,
              costCode: '12345',
            },
            testSlotAttributes: {
              slotId: 1,
              welshTest: true,
              specialNeeds: true,
              extendedTest: true,
              vehicleTypeCode: '12345',
              start: todaysDate,
            },
            applicationReference: {
              applicationId: 1,
              bookingSequence: 1,
              checkDigit: 1,
            },
          },
        },
      },
      testStatus: {
        12345678: TestStatus.Booked,
        23456789: TestStatus.Booked,
      },
    };
    testPersistenceProvider = TestBed.inject(TestPersistenceProvider);
    dataStoreProvider = TestBed.inject(DataStoreProvider);
  });

  describe('persistTests', () => {
    it('should take the tests state slice and pass it to the data store provider stringified', async () => {
      const newSpy: Spy = vi.spyOn(dataStoreProvider, 'setItem').mockResolvedValue(undefined);

      await testPersistenceProvider.persistTests(testState);

      expect(newSpy).toHaveBeenCalledTimes(1);
      expect(newSpy.mock.calls[0][0]).toBe(LocalStorageKey.TESTS);
      expect(JSON.parse(newSpy.mock.calls[0][1])).toEqual(testState);
    });

    it('skips queued old-session saves and clears after the active save finishes', async () => {
      const operations: string[] = [];
      let finishNativeWrite: () => void;
      const nativeWrite = new Promise<void>((resolve) => {
        finishNativeWrite = resolve;
      });
      vi.spyOn(dataStoreProvider, 'waitForPendingStorageOperations').mockImplementation(async () => {
        operations.push('waitForStorage');
        await nativeWrite;
      });
      const setItemSpy = vi.spyOn(dataStoreProvider, 'setItem').mockImplementation((_key, value) => {
        operations.push(`save:${value}`);
        return Promise.resolve('');
      });
      vi.spyOn(dataStoreProvider, 'getKeys').mockImplementation(async () => {
        operations.push('getKeys');
        return [LocalStorageKey.TESTS];
      });
      vi.spyOn(dataStoreProvider, 'removeItem').mockImplementation(async (key) => {
        operations.push(`remove:${key}`);
        return '';
      });

      const activeSave = testPersistenceProvider.persistTests(testState);
      await vi.waitFor(() => expect(setItemSpy).toHaveBeenCalledTimes(1));
      await vi.waitFor(() => expect(dataStoreProvider.waitForPendingStorageOperations).toHaveBeenCalledTimes(1));
      const queuedOldSave = testPersistenceProvider.persistTests({
        ...testState,
        testStatus: { ...testState.testStatus, 12345678: TestStatus.Autosaved },
      });
      const clear = testPersistenceProvider.clearPersistedTests();
      const newSessionTests: TestsModel = {
        currentTest: { slotId: null },
        startedTests: {},
        testStatus: {},
      };
      const newSessionSave = testPersistenceProvider.persistTests(newSessionTests);

      expect(dataStoreProvider.getKeys).not.toHaveBeenCalled();
      finishNativeWrite();
      await Promise.all([activeSave, queuedOldSave, clear, newSessionSave]);

      expect(operations).toEqual([
        `save:${JSON.stringify(testState)}`,
        'waitForStorage',
        'waitForStorage',
        'getKeys',
        `remove:${LocalStorageKey.TESTS}`,
        'waitForStorage',
        `save:${JSON.stringify(newSessionTests)}`,
        'waitForStorage',
      ]);
    });
  });

  describe('loadPersistedTests', () => {
    it('should return the test JSON from the data store parsed into a TestsModel', async () => {
      vi.spyOn(dataStoreProvider, 'getItem').mockResolvedValue(JSON.stringify(testState));

      const result = await testPersistenceProvider.loadPersistedTests();

      expect(dataStoreProvider.getItem).toHaveBeenCalledWith(LocalStorageKey.TESTS);
      expect(result).toEqual({
        currentTest: { slotId: '23456789' },
        startedTests: {
          23456789: testState.startedTests[23456789],
        },
        testStatus: {
          23456789: testState.testStatus[23456789],
        },
      });
    });
    it('should return null if the data store provider throws', async () => {
      vi.spyOn(dataStoreProvider, 'getItem').mockImplementation(() => {
        throw new Error('This error is being thrown by unit tests, ignore it', { cause: unitTestErrorCause });
      });

      const result = await testPersistenceProvider.loadPersistedTests();

      expect(dataStoreProvider.getItem).toHaveBeenCalledWith(LocalStorageKey.TESTS);
      expect(result).toBeNull();
    });
  });
  describe('clearPersistedTests', () => {
    it('should remove item on the data stores test key', async () => {
      await testPersistenceProvider.clearPersistedTests();

      expect(dataStoreProvider.removeItem).toHaveBeenCalledWith(LocalStorageKey.TESTS);
    });
  });
  describe('clearCachedTests', () => {
    it('should return null if there is no data in the store', () => {
      expect(testPersistenceProvider.clearCachedTests(null)).toEqual(null);
    });
    it('should remove all tests that are over 14 days old', () => {
      expect(testPersistenceProvider.clearCachedTests(testState)).toEqual({
        currentTest: { slotId: '23456789' },
        startedTests: {
          23456789: testState.startedTests[23456789],
        },
        testStatus: {
          23456789: testState.testStatus[23456789],
        },
      });
    });
  });
  describe('getTestsToDelete', () => {
    it('should return the correct tests to delete', () => {
      const result = testPersistenceProvider.getTestsToDelete(testState);
      expect(result).toEqual(['12345678']);
    });
  });
  describe('deleteTestsFromTestObject', () => {
    it('should delete the correct tests from the started tests object', () => {
      const keysToDelete = ['12345678'];
      const result = testPersistenceProvider.deleteTestsFromTestObject(testState.startedTests, keysToDelete);
      expect(result).toEqual({ 23456789: testState.startedTests[23456789] });
    });

    it('should delete the correct tests from the test status object', () => {
      const keysToDelete = ['12345678'];
      const result = testPersistenceProvider.deleteTestsFromTestObject(testState.testStatus, keysToDelete);
      expect(result).toEqual({ 23456789: TestStatus.Booked });
    });
  });
  describe('shouldResetCurrentTest', () => {
    it('should return true if the current test is in the keys to delete', () => {
      const testsToDelete = ['1', '2', '3'];
      expect(testPersistenceProvider.shouldResetCurrentTest('2', testsToDelete)).toEqual(true);
    });
    it('should return false if the current test is not in the keys to delete', () => {
      const testsToDelete = ['1', '2', '3'];
      expect(testPersistenceProvider.shouldResetCurrentTest('4', testsToDelete)).toEqual(false);
    });
  });
});

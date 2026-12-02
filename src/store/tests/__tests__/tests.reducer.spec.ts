import { TestResultCatAM2Schema } from '@dvsa/mes-test-schema/categories/AM2';
import { CatBUniqueTypes } from '@dvsa/mes-test-schema/categories/B';
import {
  Candidate,
  PreTestDeclarations,
  QuestionResult,
  TestResultCommonSchema,
} from '@dvsa/mes-test-schema/categories/common';
import { TestCategory } from '@dvsa/mes-test-schema/category-definitions/common/test-category';
import { ActionReducer } from '@ngrx/store';
import { StartE2EPracticeTest } from '@pages/fake-journal/fake-journal.actions';
import { NeverType } from '@pages/test-report/test-report.effects';
import { end2endPracticeSlotId, testReportPracticeSlotId } from '@shared/mocks/test-slot-ids.mock';
import { CompetencyOutcome } from '@shared/models/competency-outcome';
import { SetActivityCode } from '@store/tests/activity-code/activity-code.actions';
import { PopulateTestCategory } from '@store/tests/category/category.actions';
import * as candidateActions from '@store/tests/journal-data/common/candidate/candidate.actions';
import * as candidateReducer from '@store/tests/journal-data/common/candidate/candidate.reducer';
import * as preTestDeclarationActions from '@store/tests/pre-test-declarations/pre-test-declarations.actions';
import * as preTestDeclarationsReducer from '@store/tests/pre-test-declarations/pre-test-declarations.reducer';
import {
  BalanceQuestionOutcomeChanged,
  BalanceQuestionSelected,
  SafetyQuestionOutcomeChanged,
  SafetyQuestionSelected,
} from '@store/tests/test-data/cat-a-mod2/safety-and-balance/safety-and-balance.cat-a-mod2.actions';
import { SetTestStatusStarted } from '@store/tests/test-status/test-status.actions';
import { TestStatus } from '@store/tests/test-status/test-status.model';
import { UnhandledTestCategory, unhandledTestCategory$ } from '@store/tests/tests-reducer-factory';
import { beforeEach, describe, expect, it } from 'vitest';
import * as testsActions from '../tests.actions';
import { TestsModel } from '../tests.model';
import { initialState, testsReducer } from '../tests.reducer';

describe('testsReducer', () => {
  const newCandidate = { candidate: { candidateId: 456 } } as Candidate;
  const preTestDeclarations: PreTestDeclarations = preTestDeclarationsReducer.initialState;

  beforeEach(() => {
    candidateReducer.candidateReducer(null, candidateActions.PopulateCandidateDetails(newCandidate));
    preTestDeclarationsReducer.preTestDeclarationsReducer(null, preTestDeclarationActions.ClearPreTestDeclarations());
  });

  it('use the payload of a test started action to setup state for a new test', () => {
    const state = {
      currentTest: { slotId: null },
      startedTests: {},
      testStatus: {},
      completedTests: [],
    };
    const slotId = 123;
    const action = testsActions.StartTest(slotId, TestCategory.B);

    const output = testsReducer(state, action);

    expect(output.currentTest.slotId).toBe('123');
  });

  it('should use the payload of a start test report practice test action to setup state for a new test', () => {
    const state = {
      currentTest: { slotId: null },
      startedTests: {},
      testStatus: {},
      completedTests: [],
    };
    const slotId = testReportPracticeSlotId;
    const action = testsActions.StartTestReportPracticeTest(slotId);

    const output = testsReducer(state, action);

    expect(output.currentTest.slotId).toBe(testReportPracticeSlotId);
  });

  it('should reset the state when a test report practice test is started and not affect other tests', () => {
    const state: TestsModel = {
      currentTest: { slotId: testReportPracticeSlotId },
      startedTests: {
        1: {
          testData: {
            dangerousFaults: {},
            drivingFaults: {
              clearance: 1,
            },
            eyesightTest: {},
            manoeuvres: {},
            seriousFaults: {
              signalsTimed: true,
            },
            testRequirements: {},
            ETA: {},
            eco: {},
            controlledStop: {},
            vehicleChecks: {
              tellMeQuestion: {
                outcome: 'DF',
              },
              showMeQuestion: {
                outcome: 'S',
              },
            },
          },
          version: '0.0.1',
          category: null,
          journalData: null,
          activityCode: null,
          rekey: false,
          changeMarker: false,
          examinerBooked: 1,
          examinerConducted: 1,
          examinerKeyed: 1,
        },
        [testReportPracticeSlotId]: {
          testData: {
            dangerousFaults: {},
            drivingFaults: {
              moveOffSafety: 1,
            },
            manoeuvres: {},
            seriousFaults: {
              positioningNormalDriving: true,
            },
            testRequirements: {},
            ETA: {},
            eco: {},
            controlledStop: {},
            vehicleChecks: {
              tellMeQuestion: {
                outcome: 'DF',
              },
              showMeQuestion: {},
            },
          },
          version: '0.0.1',
          category: null,
          journalData: null,
          activityCode: null,
          rekey: false,
          changeMarker: false,
          examinerBooked: 1,
          examinerConducted: 1,
          examinerKeyed: 1,
        },
      },
      testStatus: {},
    };
    const slotId = testReportPracticeSlotId;
    const action = testsActions.StartTestReportPracticeTest(slotId, TestCategory.B);

    const output = testsReducer(state, action);

    const td = (output.startedTests[testReportPracticeSlotId] as NeverType<TestResultCommonSchema>)
      .testData as CatBUniqueTypes.TestData;
    const td1 = (output.startedTests[1] as NeverType<TestResultCommonSchema>).testData as CatBUniqueTypes.TestData;

    expect(td.seriousFaults.positioningNormalDriving).toBeUndefined();
    expect(td.drivingFaults.moveOffSafety).toBeUndefined();
    expect(td.vehicleChecks.tellMeQuestion.outcome).toBeUndefined();
    expect(td1.seriousFaults.signalsTimed).toEqual(true);
    expect(td1.drivingFaults.clearance).toEqual(1);
    expect(td1.vehicleChecks.tellMeQuestion.outcome).toEqual(CompetencyOutcome.DF);
    expect(td1.vehicleChecks.showMeQuestion.outcome).toEqual(CompetencyOutcome.S);
  });

  it('should ensure that all slot ids for test report practice tests are test_report_practice ', () => {
    const state = {
      currentTest: { slotId: null },
      startedTests: {},
      testStatus: {},
      completedTests: [],
    };
    const slotId = '123';
    const action = testsActions.StartTestReportPracticeTest(slotId);

    const output = testsReducer(state, action);

    expect(output.currentTest.slotId).toBe(testReportPracticeSlotId);
  });

  it('should derive the sub-states from sub-reducers', () => {
    const state: TestsModel = {
      currentTest: { slotId: null },
      startedTests: {},
      testStatus: {},
    };

    const result = testsReducer(state, testsActions.StartTest(123, TestCategory.B));
    expect(result.startedTests['123'].preTestDeclarations).toBe(preTestDeclarations);
  });

  it('should record safety and balance questions for a newly started category A module 2 test', () => {
    const safetyQuestion: QuestionResult = { code: 'M4', description: 'Safety question' };
    const balanceQuestion: QuestionResult = { code: 'B1', description: 'Balance question' };
    const reducer: ActionReducer<TestsModel> = testsReducer;
    let state = reducer(undefined, testsActions.StartTest(123, TestCategory.EUA2M2));

    state = reducer(state, SafetyQuestionSelected(safetyQuestion, 1));
    state = reducer(state, SafetyQuestionOutcomeChanged('P', 1));
    state = reducer(state, BalanceQuestionSelected(balanceQuestion, 0));
    state = reducer(state, BalanceQuestionOutcomeChanged('DF', 0));

    const { safetyAndBalanceQuestions } = (state.startedTests['123'] as TestResultCatAM2Schema).testData;
    expect(safetyAndBalanceQuestions.safetyQuestions[1]).toEqual({ ...safetyQuestion, outcome: 'P' });
    expect(safetyAndBalanceQuestions.balanceQuestions[0]).toEqual({ ...balanceQuestion, outcome: 'DF' });
  });

  it('should assign the slot ID as the current test when a test is activated', () => {
    const state: TestsModel = {
      currentTest: { slotId: '123' },
      startedTests: {},
      testStatus: {},
    };

    const result = testsReducer(state, testsActions.ActivateTest(456, TestCategory.B));
    expect(result.currentTest.slotId).toBe('456');
  });

  describe('resuming a test', () => {
    it('retains the saved data when activating the current slot', () => {
      const started = testsReducer(undefined, testsActions.StartTest(123, TestCategory.B));
      const state = testsReducer(started, SetActivityCode('1'));
      const resumed = testsReducer(state, testsActions.ActivateTest(123, TestCategory.B));

      expect(resumed).toBe(state);
      expect(resumed.startedTests['123'].activityCode).toBe('1');
      expect(testsReducer(resumed, testsActions.PersistTests())).toBe(resumed);
    });

    it('updates status without replacing the active test', () => {
      const state = testsReducer(undefined, testsActions.StartTest(123, TestCategory.B));
      const result = testsReducer(state, SetTestStatusStarted('123'));

      expect(result.testStatus['123']).toBe(TestStatus.Started);
      expect(result.startedTests).toBe(state.startedTests);
      expect(result.currentTest).toBe(state.currentTest);
    });

    it('reuses other tests and status when the active test changes', () => {
      const first = testsReducer(undefined, testsActions.StartTest(123, TestCategory.B));
      const state = testsReducer(first, testsActions.StartTest(456, TestCategory.B));
      const result = testsReducer(state, SetActivityCode('1'));

      expect(result.startedTests['456'].activityCode).toBe('1');
      expect(result.startedTests['456']).not.toBe(state.startedTests['456']);
      expect(result.startedTests['123']).toBe(state.startedTests['123']);
      expect(result.testStatus).toBe(state.testStatus);
      expect(result.currentTest).toBe(state.currentTest);
    });
  });

  describe('lifecycle handlers', () => {
    it('should not run the fallback when a lifecycle action returns the existing state', () => {
      const state = testsReducer(undefined, testsActions.StartTest(123, TestCategory.B));

      expect(testsReducer(state, testsActions.DeletePracticeModeTests())).toBe(state);
    });

    it('should unload and restore tests', () => {
      const state = testsReducer(undefined, testsActions.StartTest(123, TestCategory.B));

      expect(testsReducer(state, testsActions.UnloadTests())).toBe(initialState);
      expect(testsReducer(initialState, testsActions.LoadPersistedTestsSuccess(state))).toBe(state);
    });

    it('should merge remote tests and their statuses', () => {
      const state = testsReducer(undefined, testsActions.StartTest(123, TestCategory.B));
      const testData = state.startedTests['123'];
      const result = testsReducer(state, testsActions.LoadRemoteTests([{ slotId: '456', testData, autosave: true }]));

      expect(result.startedTests['123']).toBe(testData);
      expect(result.startedTests['456']).toBe(testData);
      expect(result.testStatus['456']).toBe(TestStatus.Autosaved);
    });

    it('should reset and delete an end-to-end practice test', () => {
      const state = testsReducer(undefined, StartE2EPracticeTest(end2endPracticeSlotId));
      const restarted = testsReducer(state, StartE2EPracticeTest(end2endPracticeSlotId));
      const result = testsReducer(restarted, testsActions.DeletePracticeModeTests());

      expect(restarted.startedTests[end2endPracticeSlotId]).not.toBe(state.startedTests[end2endPracticeSlotId]);
      expect(result.startedTests[end2endPracticeSlotId]).toBeUndefined();
      expect(result.currentTest.slotId).toBeNull();
    });

    it('should preserve the existing RemoveTestBySlotId behavior', () => {
      const first = testsReducer(undefined, testsActions.StartTest(123, TestCategory.B));
      const state = testsReducer(first, testsActions.StartTest(456, TestCategory.B));
      const result = testsReducer(state, testsActions.RemoveTestBySlotId(123));

      expect(result.startedTests['456']).toBeUndefined();
      expect(result.startedTests['123']).toBeDefined();
      expect(result.currentTest.slotId).toBeNull();
    });

    it('should continue routing status actions through the fallback', () => {
      const state = testsReducer(undefined, testsActions.StartTest(123, TestCategory.B));
      const result = testsReducer(state, SetTestStatusStarted('123'));

      expect(result.testStatus['123']).toBe(TestStatus.Started);
    });
  });

  describe('RemoveStartedTest', () => {
    it('should clear the current test when the removed test is the current test', () => {
      const started = testsReducer(undefined, testsActions.StartTest(123, TestCategory.C));

      const result = testsReducer(started, testsActions.RemoveStartedTest(123));

      expect(result.currentTest.slotId).toBeNull();
      expect(result.startedTests['123']).toBeUndefined();
      expect(result.testStatus['123']).toBeUndefined();
    });

    it('should keep the current test when a different test is removed', () => {
      const first = testsReducer(undefined, testsActions.StartTest(123, TestCategory.C));
      const second = testsReducer(first, testsActions.StartTest(456, TestCategory.C));

      const result = testsReducer(second, testsActions.RemoveStartedTest(123));

      expect(result.currentTest.slotId).toBe('456');
      expect(result.startedTests['456']).toBeDefined();
      expect(result.startedTests['123']).toBeUndefined();
    });

    it('should not recreate the removed test on subsequent actions', () => {
      const started = testsReducer(undefined, testsActions.StartTest(123, TestCategory.C));
      const removed = testsReducer(started, testsActions.RemoveStartedTest(123));

      const result = testsReducer(removed, testsActions.PersistTests());

      expect(result.startedTests['123']).toBeUndefined();
    });
  });

  describe('category derivation', () => {
    it('should store the category on the test as soon as it is started', () => {
      const result = testsReducer(undefined, testsActions.StartTest(123, TestCategory.C));

      expect(result.startedTests['123'].category).toBe(TestCategory.C);
    });

    it('should not fall through to the default reducer for actions following a test start', () => {
      const emitted: UnhandledTestCategory[] = [];
      const subscription = unhandledTestCategory$.subscribe((value) => emitted.push(value));

      const started = testsReducer(undefined, testsActions.StartTest(123, TestCategory.C));
      // testsReducer receives every action at runtime, not just those in its typed union
      testsReducer(
        started,
        PopulateTestCategory(TestCategory.C) as unknown as ReturnType<typeof testsActions.PersistTests>
      );
      subscription.unsubscribe();

      expect(emitted).toEqual([]);
    });

    it('should keep the stored category when an existing test is activated with a different category', () => {
      const started = testsReducer(undefined, testsActions.StartTest(123, TestCategory.C));

      const result = testsReducer(started, testsActions.ActivateTest(123, TestCategory.CE));

      expect(result.startedTests['123'].category).toBe(TestCategory.C);
    });

    it('should use the action category when activating a test that has not been started', () => {
      const result = testsReducer(undefined, testsActions.ActivateTest(456, TestCategory.C));

      expect(result.startedTests['456'].category).toBe(TestCategory.C);
    });
  });
});

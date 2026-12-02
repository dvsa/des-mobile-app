import { TestCategory } from '@dvsa/mes-test-schema/category-definitions/common/test-category';
import { get } from 'lodash-es';

import { Action, createFeatureSelector, createReducer, on } from '@ngrx/store';
import * as fakeJournalActions from '@pages/fake-journal/fake-journal.actions';
import { end2endPracticeSlotId, testReportPracticeSlotId } from '@shared/mocks/test-slot-ids.mock';
import * as testsActions from './tests.actions';
import { TestsModel } from './tests.model';

import { TestResultSchemasUnion } from '@dvsa/mes-test-schema/categories';
import { TestStatus } from '@store/tests/test-status/test-status.model';
import { testStatusReducer } from './test-status/test-status.reducer';
import { testsReducerFactory } from './tests-reducer-factory';

export const initialState: TestsModel = {
  currentTest: { slotId: null },
  startedTests: {},
  testStatus: {},
};

export const testsFeatureKey = 'tests';

export interface TestResultRehydration {
  autosave: boolean;
  testData: TestResultSchemasUnion;
  slotId: string;
}

const deriveSlotId = (state: TestsModel, action: Action): string | null => {
  if (action.type === testsActions.StartTestReportPracticeTest.type) {
    return testReportPracticeSlotId;
  }

  if (
    action.type === testsActions.StartTest.type ||
    action.type === testsActions.ActivateTest.type ||
    action.type === fakeJournalActions.StartE2EPracticeTest.type
  ) {
    return `${(<ReturnType<typeof testsActions.StartTest>>action).slotId}`;
  }

  return state.currentTest?.slotId ? state.currentTest.slotId : null;
};

const deriveCategory = (state: TestsModel, action: Action, slotId: string | null): TestCategory => {
  if (
    action.type === testsActions.StartTest.type ||
    action.type === testsActions.StartTestReportPracticeTest.type ||
    action.type === fakeJournalActions.StartE2EPracticeTest.type
  ) {
    return (<ReturnType<typeof testsActions.StartTest>>action).category;
  }

  // prefer the stored category so an existing test isn't run through a different category's reducer
  if (action.type === testsActions.ActivateTest.type) {
    return (
      get(state.startedTests[slotId], 'category', null) ??
      (<ReturnType<typeof testsActions.ActivateTest>>action).category
    );
  }

  return get(state.startedTests[slotId], 'category', null);
};

const createStateObject = (state: TestsModel, action: Action, slotId: string, category: TestCategory): TestsModel => {
  const previousTest = state.startedTests[slotId];

  const test = testsReducerFactory(category, action, previousTest);
  const testStatus = testStatusReducer(state.testStatus, action);
  const currentTest = state.currentTest?.slotId === slotId ? state.currentTest : { slotId };

  // If the test, testStatus, and currentTest are all unchanged, return the existing state to avoid unnecessary re-renders
  if (test === previousTest && testStatus === state.testStatus && currentTest === state.currentTest) {
    return state;
  }

  // Update the state with the new test, testStatus, and currentTest values
  return {
    ...state,
    // Only update the startedTests for the specific slotId if the test has changed
    startedTests: test === previousTest ? state.startedTests : { ...state.startedTests, [slotId]: test },
    currentTest,
    testStatus,
  };
};

const removeTest = (state: TestsModel, slotId: string): TestsModel => {
  const { [slotId]: removedStartedTest, ...updatedStartedTests } = state.startedTests;
  const { [slotId]: removedTestStatus, ...updatedTestStatus } = state.testStatus;
  return {
    ...state,
    currentTest: {
      ...initialState.currentTest,
    },
    startedTests: updatedStartedTests,
    testStatus: updatedTestStatus,
  };
};

const hydrateRemoteTests = (state: TestsModel, testResults: TestResultRehydration[]): TestsModel => {
  let started = {};
  let ts = {};

  //Create a list of new startedTests and testStatuses
  testResults.forEach((testResult) => {
    started = {
      ...started,
      [testResult.slotId]: testResult.testData,
    };

    ts = {
      ...ts,
      [testResult.slotId]: testResult.autosave ? TestStatus.Autosaved : TestStatus.Submitted,
    };
  });

  //Append the new tests to the initial startedTests and testStatus objects
  return {
    ...state,
    startedTests: {
      // retain existing startedTests
      ...state.startedTests,
      ...started,
    },
    testStatus: {
      ...state.testStatus,
      ...ts,
    },
  };
};

const removeStartedTest = (state: TestsModel, slotId: number): TestsModel => {
  const { [slotId]: removedStartTest, ...updatedStartedTests } = state.startedTests;
  const { [slotId]: removedTestStatus, ...updatedTestStatus } = state.testStatus;
  return {
    ...state,
    // don't leave currentTest pointing at a test that no longer exists, otherwise every
    // following action falls through to testsReducerFactory's default and rebuilds it as Cat B
    currentTest: state.currentTest.slotId === `${slotId}` ? { ...initialState.currentTest } : state.currentTest,
    startedTests: updatedStartedTests,
    testStatus: updatedTestStatus,
  };
};

const lifecycleHandlers = [
  on(testsActions.UnloadTests, () => initialState),
  on(testsActions.DeletePracticeModeTests, (state: TestsModel) =>
    Object.keys(state.startedTests)
      .filter((key) => key.startsWith(end2endPracticeSlotId) || key.startsWith(testReportPracticeSlotId))
      .reduce((updatedState, slotId) => removeTest(updatedState, slotId), state)
  ),
  on(testsActions.RemoveTestBySlotId, (state: TestsModel, action) => removeTest(state, deriveSlotId(state, action))),
  on(testsActions.LoadRemoteTests, (state: TestsModel, { tests }) => hydrateRemoteTests(state, tests)),
  on(testsActions.LoadPersistedTestsSuccess, (_: TestsModel, { tests }) => tests),
  on(testsActions.StartTestReportPracticeTest, (state: TestsModel, action) =>
    createStateObject(removeTest(state, testReportPracticeSlotId), action, testReportPracticeSlotId, action.category)
  ),
  on(fakeJournalActions.StartE2EPracticeTest, (state: TestsModel, action) => {
    const slotId = `${action.slotId}`;
    return slotId ? createStateObject(removeTest(state, slotId), action, slotId, action.category) : state;
  }),
  on(testsActions.RemoveStartedTest, (state: TestsModel, { slotId }) => removeStartedTest(state, slotId)),
];

const lifecycleReducer = createReducer(initialState, ...lifecycleHandlers);
// A handled action can return the same state, so reference equality cannot identify the fallback.
const lifecycleTypes = new Set<string>(lifecycleHandlers.flatMap((handler) => handler.types));

/**
 * Handles actions relating to a particular test by finding which test the actions apply to
 * and applying a test capture domain concept reducer against that test's portion of the state.
 * @param state Test state for all tests
 * @param action The action to modify the state
 */
export function testsReducer(state = initialState, action: Action): TestsModel {
  // If the action is a lifecycle action, handle it with the lifecycle reducer
  if (lifecycleTypes.has(action.type)) {
    return lifecycleReducer(state, action);
  }

  // If the action is not a lifecycle action, find the slotId and category for the test it applies to
  const slotId = deriveSlotId(state, action);
  // If the action is not a lifecycle action and does not apply to a test, return the state unchanged
  return slotId ? createStateObject(state, action, slotId, deriveCategory(state, action, slotId)) : state;
}

export const getTests = createFeatureSelector<TestsModel>('tests');

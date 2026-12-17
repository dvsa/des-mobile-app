import { HttpErrorResponse, HttpResponse, HttpStatusCode } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { TestSlot } from '@dvsa/mes-journal-schema';
import { CategoryCode, ConductedLanguage, Examiner, TestSlotAttributes } from '@dvsa/mes-test-schema/categories/common';
import { TestCategory } from '@dvsa/mes-test-schema/category-definitions/common/test-category';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Action, Store, select } from '@ngrx/store';
import { find, get, has, omit, startsWith } from 'lodash-es';
import { EMPTY, asapScheduler, defer, from, interval, of } from 'rxjs';
import {
  catchError,
  concatMap,
  distinct,
  filter,
  map,
  mergeMap,
  observeOn,
  switchMap,
  takeUntil,
  withLatestFrom,
} from 'rxjs/operators';

import { version } from '@environments/test-schema-version';
import {
  DelegatedRekeySearchModel,
  getDelegatedRekeySearchState,
} from '@pages/delegated-rekey-search/delegated-rekey-search.reducer';
import { getBookedTestSlot as getDelegatedBookedTestSlot } from '@pages/delegated-rekey-search/delegated-rekey-search.selector';
import { RekeySearchModel, getRekeySearchState } from '@pages/rekey-search/rekey-search.reducer';
import { getBookedTestSlot } from '@pages/rekey-search/rekey-search.selector';
import { AppConfigProvider } from '@providers/app-config/app-config';
import { AuthenticationProvider } from '@providers/authentication/authentication';
import { LogHelper } from '@providers/logs/logs-helper';
import { NavigationStateProvider } from '@providers/navigation-state/navigation-state';
import { NetworkConnectionStatus, NetworkStateProvider } from '@providers/network-state/network-state';
import { TestPersistenceProvider } from '@providers/test-persistence/test-persistence';
import { TestSubmissionProvider, TestToSubmit } from '@providers/test-submission/test-submission';
import { end2endPracticeSlotId, testReportPracticeSlotId } from '@shared/mocks/test-slot-ids.mock';
import { LogType } from '@shared/models/log.model';
import { StoreModel } from '@shared/models/store.model';
import { selectVersionNumber } from '@store/app-info/app-info.selectors';
import { SaveLog } from '@store/logs/logs.actions';
import { ProvisionalLicenseNotReceived } from '@store/tests/pass-completion/pass-completion.actions';
import {
  D255No,
  IndependentDrivingTypeChanged,
  RouteNumberChanged,
} from '@store/tests/test-summary/test-summary.actions';
import { createPopulateVehicleDimensionsAction } from '@store/tests/vehicle-details/vehicle-details.action.creator';
import { JournalModel } from '../journal/journal.model';
import { getJournalState } from '../journal/journal.reducer';
import { getSlotsOnDate, getSlotsOnSelectedDate } from '../journal/journal.selector';
import { testReportPracticeModeSlot } from './__mocks__/tests.mock';
import { PopulateAppVersion } from './app-version/app-version.actions';
import { PopulateTestCategory } from './category/category.actions';
import { PopulateConductedLanguage } from './communication-preferences/communication-preferences.actions';
import { Language } from './communication-preferences/communication-preferences.model';
import { StartDelegatedTest } from './delegated-test/delegated-test.actions';
import { SetExaminerBooked } from './examiner-booked/examiner-booked.actions';
import { SetExaminerConducted } from './examiner-conducted/examiner-conducted.actions';
import { SetExaminerKeyed } from './examiner-keyed/examiner-keyed.actions';
import { PopulateApplicationReference } from './journal-data/common/application-reference/application-reference.actions';
import { createPopulateCandidateDetailsAction } from './journal-data/common/candidate/candidate.action-creator';
import { PopulateCandidateDetails } from './journal-data/common/candidate/candidate.actions';
import { PopulateExaminer } from './journal-data/common/examiner/examiner.actions';
import { getStaffNumber } from './journal-data/common/examiner/examiner.selector';
import { PopulateTestCentre } from './journal-data/common/test-centre/test-centre.actions';
import { extractTestCentre } from './journal-data/common/test-centre/test-centre.selector';
import {
  PopulateTestSlotAttributes,
  SetWelshTestMarker,
} from './journal-data/common/test-slot-attributes/test-slot-attributes.actions';
import { extractTestSlotAttributes } from './journal-data/common/test-slot-attributes/test-slot-attributes.selector';
import { OtherReasonUpdated, OtherSelected } from './rekey-reason/rekey-reason.actions';
import { MarkAsNonRekey, MarkAsRekey } from './rekey/rekey.actions';
import { PopulateTestSchemaVersion } from './schema-version/schema-version.actions';
import {
  InitialiseVehicleChecks as InitialiseVehicleChecksCatC,
  SetFullLicenceHeld as SetFullLicenceHeldCatC,
} from './test-data/cat-c/vehicle-checks/vehicle-checks.cat-c.action';
import {
  InitializeVehicleChecks as InitializeVehicleChecksCatD,
  SetFullLicenceHeld as SetFullLicenceHeldCatD,
} from './test-data/cat-d/vehicle-checks/vehicle-checks.cat-d.action';
import * as testStatusActions from './test-status/test-status.actions';
import { TestStatus } from './test-status/test-status.model';
import { unhandledTestCategory$ } from './tests-reducer-factory';
import * as testActions from './tests.actions';
import { SendCompletedTests, StartTest, StopSendingCompletedTests } from './tests.actions';
import { TestsModel } from './tests.model';
import { getTests } from './tests.reducer';
import { getCurrentTest, getCurrentTestSlotId, getCurrentTestStatus, isPracticeMode } from './tests.selector';
import { GearboxCategoryChanged } from './vehicle-details/vehicle-details.actions';

@Injectable()
export class TestsEffects {
  // every 2 minutes
  private static readonly interval = 120000;

  constructor(
    private actions$: Actions,
    private testPersistenceProvider: TestPersistenceProvider,
    private testSubmissionProvider: TestSubmissionProvider,
    private appConfigProvider: AppConfigProvider,
    private networkStateProvider: NetworkStateProvider,
    private store$: Store<StoreModel>,
    public authenticationProvider: AuthenticationProvider,
    private navigationStateProvider: NavigationStateProvider,
    private logHelper: LogHelper
  ) {}

  persistTestsEffect$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(testActions.PersistTests),
        concatMap((action) =>
          of(action).pipe(
            withLatestFrom(
              this.store$.pipe(select(getTests)),
              this.store$.pipe(select(getTests), select(isPracticeMode))
            )
          )
        ),
        filter(([, , practiceMode]) => !practiceMode),
        // The persistence provider queues writes and invalidates queued snapshots on logout.
        // mergeMap submits each snapshot immediately so it can be invalidated before it starts.
        mergeMap(([, tests]) => this.persistTestSnapshot(tests))
      ),
    { dispatch: false }
  );

  private persistTestSnapshot(tests: TestsModel) {
    return defer(() => this.testPersistenceProvider.persistTests(this.getSaveableTestsObject(tests))).pipe(
      catchError((err) => {
        this.store$.dispatch(
          SaveLog({
            payload: this.logHelper.createLog(LogType.ERROR, 'Error in PersistTests', err),
          })
        );
        return EMPTY;
      })
    );
  }

  getSaveableTestsObject(tests: TestsModel): TestsModel {
    const testsNotToSave = Object.keys(tests.startedTests).filter((key) => {
      return startsWith(key, testReportPracticeSlotId) || startsWith(key, end2endPracticeSlotId);
    });

    return {
      currentTest: {
        slotId: testsNotToSave.includes(tests.currentTest.slotId) ? null : tests.currentTest.slotId,
      },
      startedTests: omit(tests.startedTests, testsNotToSave),
      testStatus: omit(tests.testStatus, testsNotToSave),
    };
  }

  loadPersistedTestsEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.LoadPersistedTests),
      switchMap(() =>
        from(this.testPersistenceProvider.loadPersistedTests()).pipe(
          filter((testsModel) => testsModel !== null),
          map((testsModel) => testActions.LoadPersistedTestsSuccess(testsModel)),
          catchError((err) => {
            this.store$.dispatch(
              SaveLog({
                payload: this.logHelper.createLog(LogType.ERROR, 'Error in LoadPersistedTests', err),
              })
            );
            return of(testActions.LoadPersistedTestsFailure());
          })
        )
      )
    )
  );

  unhandledTestCategoryEffect$ = createEffect(() =>
    unhandledTestCategory$.pipe(
      // so exclude this effect's own action and log each category/action/state combo once
      filter(({ actionType }) => actionType !== SaveLog.type),
      // the default branch runs on every action for the current test (SaveLog included),
      // so only log once per category/action/state combo to avoid flooding / a feedback loop
      distinct(({ category, actionType, hasState }) => `${category}|${actionType}|${hasState}`),
      // emitted from inside the reducer - defer so we don't dispatch mid-reduce
      observeOn(asapScheduler),
      map(({ category, actionType, hasState }) =>
        SaveLog({
          payload: this.logHelper.createLog(
            LogType.WARNING,
            'testsReducerFactory fell through to default reducer',
            `Unhandled category: ${category}, action: ${actionType}, hasState: ${hasState}`
          ),
        })
      )
    )
  );

  startTestEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.StartTest),
      concatMap((action) =>
        of(action).pipe(
          withLatestFrom(
            this.store$.pipe(select(getJournalState)),
            this.store$.pipe(select(getRekeySearchState)),
            this.store$.pipe(select(getDelegatedRekeySearchState)),
            this.store$.pipe(select(selectVersionNumber))
          )
        )
      ),
      switchMap(
        ([startTestAction, journal, rekeySearch, delegatedRekeySearch, appVersion]: [
          ReturnType<typeof StartTest>,
          JournalModel,
          RekeySearchModel,
          DelegatedRekeySearchModel,
          string,
        ]) => {
          const isRekeySearch = this.navigationStateProvider.isRekeySearch();
          const isDelegatedRekeySearch = this.navigationStateProvider.isDelegatedExaminerRekeySearch();
          const employeeId = this.authenticationProvider.getEmployeeId() || journal.examiner.staffNumber;

          let slot: TestSlot;
          let examiner: Examiner;

          const examinerKeyed: string = employeeId;

          let examinerBooked: string;

          if (isDelegatedRekeySearch) {
            slot = getDelegatedBookedTestSlot(delegatedRekeySearch);
            examiner = {
              staffNumber: get(slot, 'examinerId'),
            };
          } else if (isRekeySearch) {
            examinerBooked = getStaffNumber(rekeySearch);
            examiner = {
              staffNumber: examinerBooked,
            };
            slot = getBookedTestSlot(rekeySearch);
          } else {
            examinerBooked = journal.examiner.staffNumber;
            examiner = journal.examiner;

            const slots = startTestAction.startDate
              ? getSlotsOnDate(journal, startTestAction.startDate)
              : getSlotsOnSelectedDate(journal);

            const slotData = slots.map((s) => s.slotData);
            slot = slotData.find((data) => data.slotDetail.slotId === startTestAction.slotId && has(data, 'booking'));
          }
          const testSlotAttributes: TestSlotAttributes = extractTestSlotAttributes(slot);
          const conductedLanguage: ConductedLanguage = testSlotAttributes.welshTest
            ? Language.CYMRAEG
            : Language.ENGLISH;

          const arrayOfActions: Action[] = [
            PopulateTestCategory(startTestAction.category),
            PopulateExaminer(examiner),
            PopulateApplicationReference(slot.booking.application),
            createPopulateCandidateDetailsAction(startTestAction.category, slot.booking),
            PopulateTestSlotAttributes(testSlotAttributes),
            PopulateTestCentre(extractTestCentre(slot)),
            SetExaminerBooked(Number.parseInt(examinerBooked, 10) ? Number.parseInt(examinerBooked, 10) : null),
            SetExaminerConducted(Number.parseInt(examinerBooked, 10) ? Number.parseInt(examinerBooked, 10) : null),
            SetExaminerKeyed(Number.parseInt(examinerKeyed, 10) ? Number.parseInt(examinerKeyed, 10) : null),
            PopulateConductedLanguage(conductedLanguage),
            PopulateTestSchemaVersion(version),
            PopulateAppVersion(appVersion),
          ];

          if (
            startTestAction.category !== TestCategory.B &&
            startTestAction.category !== TestCategory.ADI2 &&
            startTestAction.category !== TestCategory.ADI3
          ) {
            arrayOfActions.push(
              createPopulateVehicleDimensionsAction(startTestAction.category, slot.booking.application)
            );
          }

          if (!startTestAction.delegatedTest) {
            // non-delegated
            if (startTestAction.rekey) {
              arrayOfActions.push(MarkAsRekey());
            } else {
              arrayOfActions.push(MarkAsNonRekey());
            }
          } else {
            // delegated
            arrayOfActions.push(MarkAsRekey());
            arrayOfActions.push(StartDelegatedTest());
            arrayOfActions.push(OtherSelected(true));
            arrayOfActions.push(OtherReasonUpdated('Delegated Examiner'));
          }

          arrayOfActions.push(testStatusActions.SetTestStatusStarted(startTestAction.slotId.toString()));

          if (
            startTestAction.category === TestCategory.C ||
            startTestAction.category === TestCategory.C1 ||
            startTestAction.category === TestCategory.C1E ||
            startTestAction.category === TestCategory.CE
          ) {
            arrayOfActions.push(InitialiseVehicleChecksCatC(startTestAction.category));
          }
          if (
            startTestAction.category === TestCategory.D ||
            startTestAction.category === TestCategory.D1 ||
            startTestAction.category === TestCategory.D1E ||
            startTestAction.category === TestCategory.DE
          ) {
            arrayOfActions.push(InitializeVehicleChecksCatD(startTestAction.category));
          }
          if (
            startTestAction.category === TestCategory.CM ||
            startTestAction.category === TestCategory.C1M ||
            startTestAction.category === TestCategory.C1EM ||
            startTestAction.category === TestCategory.CEM ||
            startTestAction.category === TestCategory.DM ||
            startTestAction.category === TestCategory.D1M ||
            startTestAction.category === TestCategory.D1EM ||
            startTestAction.category === TestCategory.DEM
          ) {
            arrayOfActions.push(D255No());
            arrayOfActions.push(ProvisionalLicenseNotReceived());
          }
          if (startTestAction.category === TestCategory.C || startTestAction.category === TestCategory.C1) {
            arrayOfActions.push(SetFullLicenceHeldCatC(false));
          }
          if (startTestAction.category === TestCategory.D || startTestAction.category === TestCategory.D1) {
            arrayOfActions.push(SetFullLicenceHeldCatD(false));
          }
          if (
            startTestAction.category === TestCategory.F ||
            startTestAction.category === TestCategory.G ||
            startTestAction.category === TestCategory.H ||
            startTestAction.category === TestCategory.K
          ) {
            arrayOfActions.push(GearboxCategoryChanged('Manual'));
            arrayOfActions.push(RouteNumberChanged(88));
            arrayOfActions.push(IndependentDrivingTypeChanged('N/A'));
          }
          if (startTestAction.category === TestCategory.ADI3 || startTestAction.category === TestCategory.SC) {
            arrayOfActions.push(SetWelshTestMarker(false));
          }

          return arrayOfActions;
        }
      )
    )
  );

  activateTestEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.ActivateTest),
      filter((action) => action.rekey),
      map((action) => {
        const activateTestAction = action as ReturnType<typeof testActions.ActivateTest>;
        if (activateTestAction.rekey) {
          return MarkAsRekey();
        }
      })
    )
  );

  startPracticeTestEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.StartTestReportPracticeTest),
      switchMap(() => {
        const slotData = {
          ...testReportPracticeModeSlot,
        };

        return [
          PopulateTestCategory(slotData.booking.application.testCategory as CategoryCode),
          PopulateApplicationReference(slotData.booking.application),
          PopulateCandidateDetails(slotData.booking.candidate),
        ];
      })
    )
  );

  startSendingCompletedTestsEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.StartSendingCompletedTests),
      switchMap(() => {
        return interval(this.appConfigProvider.getAppConfig()?.tests.autoSendInterval || TestsEffects.interval).pipe(
          takeUntil(this.actions$.pipe(ofType(StopSendingCompletedTests))),
          map(() => testActions.SendCompletedTests())
        );
      })
    )
  );

  sendPartialTest$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testStatusActions.SetTestStatusWriteUp),
      map(() => testActions.SendCompletedTests())
    )
  );

  sendCompletedTestsEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.SendCompletedTests),
      concatMap((action) => of(action).pipe(withLatestFrom(this.store$.pipe(select(getTests))))),
      filter(() => this.networkStateProvider.getNetworkState() === NetworkConnectionStatus.ONLINE),
      switchMap(([, tests]: [ReturnType<typeof SendCompletedTests>, TestsModel]) => {
        const completedTestKeys = Object.keys(tests.testStatus).filter(
          (slotId: string) =>
            slotId !== testReportPracticeSlotId &&
            !startsWith(slotId, end2endPracticeSlotId) &&
            (tests.testStatus[slotId] === TestStatus.Completed || tests.testStatus[slotId] === TestStatus.WriteUp) &&
            !tests.startedTests[slotId]?.rekey
        );

        const completedTests: TestToSubmit[] = completedTestKeys.map((slotId: string, index: number) => ({
          index,
          slotId,
          payload: tests.startedTests[slotId],
          status: tests.testStatus[slotId],
        }));

        if (completedTests.length === 0) {
          return of(testActions.SendCompletedNoneSent());
        }

        return this.testSubmissionProvider.submitTests(completedTests).pipe(
          switchMap((responses: HttpResponse<never>[]) => {
            return responses.map((response, index) => {
              const matchedTests = find(completedTests, ['index', index]);
              if (response.status === HttpStatusCode.Created) {
                return matchedTests.status === TestStatus.WriteUp
                  ? testActions.SendPartialTestSuccess(matchedTests.slotId, matchedTests.status)
                  : testActions.SendCompletedTestSuccess(matchedTests.slotId, matchedTests.status);
              }
              return matchedTests.status === TestStatus.WriteUp
                ? testActions.SendPartialTestsFailure()
                : testActions.SendCompletedTestsFailure();
            });
          })
        );
      })
    )
  );

  sendPartialTestSuccessEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.SendPartialTestSuccess),
      switchMap((action) => {
        return [testStatusActions.SetTestStatusAutosaved(action.payload), testActions.PersistTests()];
      })
    )
  );

  sendCompletedTestsSuccessEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.SendCompletedTestSuccess),
      switchMap((action) => {
        return [testStatusActions.SetTestStatusSubmitted(action.payload), testActions.PersistTests()];
      })
    )
  );

  setTestStatusCompletedEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testStatusActions.SetTestStatusCompleted),
      concatMap((action) =>
        of(action).pipe(withLatestFrom(this.store$.pipe(select(getTests), select(getCurrentTest))))
      ),
      map(() => testActions.SendCompletedTests())
    )
  );

  sendCurrentTestEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.SendCurrentTest),
      concatMap((action) => of(action).pipe(withLatestFrom(this.store$.pipe(select(getTests))))),
      switchMap(([, tests]: [testActions.TestActionsTypes, TestsModel]) => {
        const slotId = getCurrentTestSlotId(tests);
        const test = getCurrentTest(tests);
        const testStatus = getCurrentTestStatus(tests);

        const testToSubmit: TestToSubmit = {
          slotId,
          index: 0,
          payload: test,
          status: testStatus,
        };

        return this.testSubmissionProvider.submitTest(testToSubmit).pipe(
          map((response: HttpResponse<unknown> | HttpErrorResponse) => {
            if (response.status === HttpStatusCode.Created) {
              return testActions.SendCurrentTestSuccess();
            }
            return testActions.SendCurrentTestFailure(response.status === HttpStatusCode.Conflict);
          })
        );
      })
    )
  );

  sendCurrentTestSuccessEffect$ = createEffect(() =>
    this.actions$.pipe(
      ofType(testActions.SendCurrentTestSuccess),
      concatMap((action) =>
        of(action).pipe(withLatestFrom(this.store$.pipe(select(getTests), select(getCurrentTestSlotId))))
      ),
      switchMap(([, slotId]: [testActions.TestActionsTypes, string]) => {
        return [testStatusActions.SetTestStatusSubmitted(slotId), testActions.PersistTests()];
      })
    )
  );
}

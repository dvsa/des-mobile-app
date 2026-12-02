import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { KeepAwake as Insomnia } from '@capacitor-community/keep-awake';
import { ScreenOrientation } from '@capawesome/capacitor-screen-orientation';
import { JournalData, TestResultCommonSchema, TestSlotAttributes } from '@dvsa/mes-test-schema/categories/common';
import { TestCategory } from '@dvsa/mes-test-schema/category-definitions/common/test-category';
import { ModalController } from '@ionic/angular';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Store, StoreModule } from '@ngrx/store';
import { TranslateService } from '@ngx-translate/core';
import { MockComponent } from 'ng-mocks';
import { Observable, Subscription, firstValueFrom } from 'rxjs';

import { CandidateSectionComponent } from '@components/common/candidate-section/candidate-section';
import { EndTestLinkComponent } from '@components/common/end-test-link/end-test-link';
import { PracticeModeOptionsBar } from '@components/common/practice-mode-options-bar/practice-mode-options-bar';
import { LockScreenIndicator } from '@components/common/screen-lock-indicator/lock-screen-indicator';
import { SignatureComponent } from '@components/common/signature/signature';
import { provideBasePageMocks } from '@mocks/test-providers';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { GetCandidateLicenceData } from '@pages/candidate-licence/candidate-licence.actions';
import { TestFlowPageNames } from '@pages/page-names.constants';

import { DateTimeProviderMock } from '@providers/date-time/__mocks__/date-time.mock';
import { DateTimeProvider } from '@providers/date-time/date-time';
import { DeviceAuthenticationProviderMock } from '@providers/device-authentication/__mocks__/device-authentication.mock';
import { DeviceAuthenticationProvider } from '@providers/device-authentication/device-authentication';

import { DeviceProvider } from '@providers/device/device';
import { BasePageComponent } from '@shared/classes/base-page';
import { StoreModel } from '@shared/models/store.model';
import { candidateMock } from '@store/tests/__mocks__/tests.mock';
import * as communicationPreferenceActions from '@store/tests/communication-preferences/communication-preferences.actions';
import { Language } from '@store/tests/communication-preferences/communication-preferences.model';
import { PopulateCandidateDetails } from '@store/tests/journal-data/common/candidate/candidate.actions';
import { CbtNumberChanged } from '@store/tests/pre-test-declarations/cat-a/pre-test-declarations.cat-a.actions';
import * as preTestDeclarationsActions from '@store/tests/pre-test-declarations/pre-test-declarations.actions';
import {
  ToggleInsuranceDeclaration,
  ToggleResidencyDeclaration,
} from '@store/tests/pre-test-declarations/pre-test-declarations.actions';
import { initialState as preTestDeclarationInitialState } from '@store/tests/pre-test-declarations/pre-test-declarations.reducer';
import { ActivateTest, LoadPersistedTestsSuccess, StartTest } from '@store/tests/tests.actions';
import { TestsModel } from '@store/tests/tests.model';
import { testsReducer } from '@store/tests/tests.reducer';
import { CBTNumberComponent } from '../components/cbt-number/cbt-number';
import { ConductedLanguageComponent } from '../components/conducted-language/conducted-language';
import { InsuranceDeclarationComponent } from '../components/insurance-declaration/insurance-declaration';
import { ManoeuvresPassCertificateComponent } from '../components/manoeuvres-pass-cert/manoeuvres-pass-cert';
import { ResidencyDeclarationComponent } from '../components/residency-declaration/residency-declaration';
import { WaitingRoomValidationError } from '../waiting-room.actions';
import { WaitingRoomPage } from '../waiting-room.page';

describe('WaitingRoomPage', () => {
  let fixture: ComponentFixture<WaitingRoomPage>;
  let component: WaitingRoomPage;
  let store$: Store<StoreModel>;
  let deviceProvider: DeviceProvider;
  let deviceAuthenticationProvider: DeviceAuthenticationProvider;
  let translate: TranslateService;
  let modalController: ModalController;
  let router: Router;

  const initialState = {
    appInfo: { employeeId: '123456' },
    tests: {
      currentTest: {
        slotId: '123',
      },
      testStatus: {},
      startedTests: {
        123: {
          version: '1',
          rekey: false,
          activityCode: '1',
          passCompletion: {
            passCertificateNumber: 'test',
            code78Present: true,
          },
          category: TestCategory.C,
          changeMarker: null,
          examinerBooked: null,
          examinerConducted: null,
          examinerKeyed: null,
          journalData: {
            examiner: null,
            testCentre: null,
            testSlotAttributes: {
              extendedTest: false,
            } as TestSlotAttributes,
            applicationReference: null,
            candidate: {
              candidateName: {
                firstName: 'Firstname',
                lastName: 'Lastname',
              },
            },
          },
          testData: {
            vehicleChecks: {
              fullLicenceHeld: false,
              showMeQuestions: null,
              tellMeQuestions: null,
            },
            safetyQuestions: {
              questions: [
                {
                  outcome: 'DF',
                  description: 'Fire Extinguisher',
                },
                {
                  outcome: 'DF',
                  description: 'Emergency exit',
                },
                {
                  outcome: 'P',
                  description: 'Fuel cutoff',
                },
              ],
              faultComments: '',
            },
          },
        } as TestResultCommonSchema,
      },
    } as TestsModel,
  } as StoreModel;

  beforeEach(() => {
    TestBed.configureTestingModule({
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      imports: [
        RouterModule.forRoot([]),
        StoreModule.forRoot({}),
        StoreModule.forFeature('tests', () => ({
          currentTest: {
            slotId: '123',
          },
          testStatus: {},
          startedTests: {
            123: {
              category: TestCategory.C,
              preTestDeclarations: preTestDeclarationInitialState,
              postTestDeclarations: {
                healthDeclarationAccepted: false,
                passCertificateNumberReceived: false,
                postTestSignature: '',
              },
              journalData: {
                candidate: candidateMock,
                testSlotAttributes: {
                  welshTest: false,
                },
              },
              communicationPreferences: {
                updatedEmaill: 'test@mail.com',
                communicationMethod: 'Email',
                conductedLanguage: 'Cymraeg',
              },
            },
          },
        })),
        WaitingRoomPage,
        MockComponent(PracticeModeOptionsBar),
        MockComponent(EndTestLinkComponent),
        MockComponent(LockScreenIndicator),
        MockComponent(CandidateSectionComponent),
        MockComponent(ConductedLanguageComponent),
        MockComponent(InsuranceDeclarationComponent),
        MockComponent(ResidencyDeclarationComponent),
        MockComponent(SignatureComponent),
        MockComponent(ManoeuvresPassCertificateComponent),
        MockComponent(CBTNumberComponent),
      ],
      providers: [
        provideBasePageMocks(),
        {
          provide: DeviceAuthenticationProvider,
          useClass: DeviceAuthenticationProviderMock,
        },
        {
          provide: DateTimeProvider,
          useClass: DateTimeProviderMock,
        },
        provideMockStore({ initialState }),
      ],
    });

    fixture = TestBed.createComponent(WaitingRoomPage);
    component = fixture.componentInstance;
    deviceProvider = TestBed.inject(DeviceProvider);
    deviceAuthenticationProvider = TestBed.inject(DeviceAuthenticationProvider);
    translate = TestBed.inject(TranslateService);
    translate.setFallbackLang('en');
    store$ = TestBed.inject(Store);
    modalController = TestBed.inject(ModalController);
    router = TestBed.inject(Router);
    vi.spyOn(store$, 'dispatch').mockReturnValue(undefined);
    component.subscription = new Subscription();
  });

  describe('Class', () => {
    describe('residencyDeclarationChanged', () => {
      it('should emit a residency declaration toggle action when changed', () => {
        component.residencyDeclarationChanged(true);

        expect(store$.dispatch).toHaveBeenCalledWith(ToggleResidencyDeclaration(true));
      });
    });

    describe('insuranceDeclarationChanged', () => {
      it('should emit an insurance declaration toggle action when changed', () => {
        component.insuranceDeclarationChanged(true);

        expect(store$.dispatch).toHaveBeenCalledWith(ToggleInsuranceDeclaration(true));
      });
    });

    describe('manoeuvresPassCertNumberChanged', () => {
      it('should emit a manoeuvre pass cert number action with payload', () => {
        component.manoeuvresPassCertNumberChanged('123');
        expect(store$.dispatch).toHaveBeenCalledWith(preTestDeclarationsActions.ManoeuvresPassCertNumberChanged('123'));
      });

      it('should dispatch ManoeuvresPassCertNumberChanged with null if no certificate number is provided', () => {
        component.manoeuvresPassCertNumberChanged('');
        expect(store$.dispatch).toHaveBeenCalledWith(preTestDeclarationsActions.ManoeuvresPassCertNumberChanged(null));
      });
    });

    describe('dispatchCandidateChoseToProceedInWelsh', () => {
      it('it should dispatch CandidateChoseToProceedWithTestInWelsh action', () => {
        component.dispatchCandidateChoseToProceedInWelsh();
        expect(store$.dispatch).toHaveBeenCalledWith(
          communicationPreferenceActions.CandidateChoseToProceedWithTestInWelsh(Language.CYMRAEG)
        );
      });
    });

    describe('dispatchCandidateChoseToProceedInEnglish', () => {
      it('it should dispatch CandidateChoseToProceedWithTestInEnglish action', () => {
        component.dispatchCandidateChoseToProceedInEnglish();
        expect(store$.dispatch).toHaveBeenCalledWith(
          communicationPreferenceActions.CandidateChoseToProceedWithTestInEnglish(Language.ENGLISH)
        );
      });
    });

    describe('showCandidateDataMissingError', () => {
      it('should create an error modal', async () => {
        const mockModalElement: Partial<HTMLIonModalElement> = {
          present: async () => {},
          onWillDismiss: async () => Promise.resolve({ data: null, role: '' }),
          addEventListener: () => {},
          removeEventListener: () => {},
        };

        vi.spyOn(modalController, 'create').mockReturnValue(Promise.resolve(mockModalElement as HTMLIonModalElement));
        await component.showCandidateDataMissingError();
        expect(modalController.create).toHaveBeenCalled();
      });
    });

    describe('ionViewDidEnter', () => {
      beforeEach(() => {
        vi.spyOn(Insomnia, 'keepAwake').mockReturnValue(Promise.resolve());
        vi.spyOn(ScreenOrientation, 'lock').mockReturnValue(Promise.resolve());
      });
      it('should not enable single app mode if on ios and in practice mode', async () => {
        vi.spyOn(BasePageComponent.prototype, 'isIos').mockReturnValue(true);
        component.isEndToEndPracticeMode = true;
        await component.ionViewDidEnter();
        expect(deviceProvider.enableSingleAppMode).not.toHaveBeenCalled();
      });

      it('should enable single app mode if on ios and not in practice mode', async () => {
        vi.spyOn(BasePageComponent.prototype, 'isIos').mockReturnValue(true);
        component.isEndToEndPracticeMode = false;
        await component.ionViewDidEnter();
        expect(deviceProvider.enableSingleAppMode).toHaveBeenCalled();
      });

      it('should keep the device awake', async () => {
        vi.spyOn(BasePageComponent.prototype, 'isIos').mockReturnValue(true);
        component.isEndToEndPracticeMode = false;
        await component.ionViewDidEnter();
        expect(Insomnia.keepAwake).toHaveBeenCalled();
      });

      it('should dispatch the action which calls out for candidate licence data', async () => {
        await component.ionViewDidEnter();
        expect(store$.dispatch).toHaveBeenCalledWith(GetCandidateLicenceData());
      });
    });

    describe('ionViewWillEnter', () => {
      it('should setup subscription if merged is present', () => {
        component.merged$ = new Observable<string | boolean>();
        component.ionViewWillEnter();

        expect(component.subscription).toBeDefined();
      });
    });

    describe('canDeActivate', () => {
      it('should call through to triggerLockScreen', async () => {
        await component.canDeActivate();
        expect(deviceAuthenticationProvider.triggerLockScreen).toHaveBeenCalled();
      });
    });

    describe('shouldNavigateToCandidateLicenceDetails', () => {
      it('should return true if rekey is false and test category is not ADI3 or SC', () => {
        component.isRekey = false;
        component.testCategory = TestCategory.B;
        expect(component.shouldNavigateToCandidateLicenceDetails()).toEqual(true);
      });
      it('should return false if rekey is true and test category is not ADI3 or SC', () => {
        component.isRekey = true;
        component.testCategory = TestCategory.B;
        expect(component.shouldNavigateToCandidateLicenceDetails()).toEqual(false);
      });
      [TestCategory.ADI3, TestCategory.SC].forEach((val) => {
        it(`should return false if rekey is false and test category is ${val}`, () => {
          component.isRekey = false;
          component.testCategory = val;
          expect(component.shouldNavigateToCandidateLicenceDetails()).toEqual(false);
        });
      });
    });

    describe('ionViewDidLeave', () => {
      it('should unsubscribe from the subscription if there is one', () => {
        component.subscription = new Subscription();
        vi.spyOn(component.subscription, 'unsubscribe').mockReturnValue(undefined);
        component.ionViewDidLeave();
        expect(component.subscription.unsubscribe).toHaveBeenCalled();
      });
    });

    describe('ngOnInit', () => {
      it('should resolve state variables', () => {
        component.ngOnInit();

        component.pageState.showManoeuvresPassCertNumber$.subscribe((res) => expect(res).toEqual(true));
        component.pageState.showCbtNumber$.subscribe((res) => expect(res).toEqual(false));
        component.pageState.showResidencyDec$.subscribe((res) => expect(res).toEqual(true));
      });

      it('shows saved candidate data when a current test is resumed and the page is re-entered', async () => {
        const mockStore = TestBed.inject(MockStore<StoreModel>);
        let tests = testsReducer(undefined, StartTest(123, TestCategory.B));
        tests = testsReducer(tests, PopulateCandidateDetails(candidateMock));
        tests = testsReducer(undefined, LoadPersistedTestsSuccess(tests));
        mockStore.setState({ ...initialState, tests });
        component.ngOnInit();
        component.ionViewWillEnter();

        expect(await firstValueFrom(component.pageState.candidateName$)).toBe('Miss Practice Mode');
        component.ionViewDidLeave();
        const resumed = testsReducer(tests, ActivateTest(123, TestCategory.B));
        mockStore.setState({ ...initialState, tests: resumed });
        component.ionViewWillEnter();

        expect(await firstValueFrom(component.pageState.candidateName$)).toBe('Miss Practice Mode');
        expect(await firstValueFrom(component.pageState.testCategory$)).toBe(TestCategory.B);
      });
    });

    describe('cbtNumberChanged', () => {
      it('should dispatch SignatureDataChanged with parameter passed', () => {
        component.cbtNumberChanged('test');
        expect(store$.dispatch).toHaveBeenCalledWith(CbtNumberChanged('test'));
      });
    });

    describe('signatureChanged', () => {
      it('should dispatch SignatureDataChanged with parameter passed', () => {
        component.signatureChanged('test');
        expect(store$.dispatch).toHaveBeenCalledWith(preTestDeclarationsActions.SignatureDataChanged('test'));
      });
    });

    describe('signatureCleared', () => {
      it('should dispatch SignatureDataCleared', () => {
        component.signatureCleared();
        expect(store$.dispatch).toHaveBeenCalledWith(preTestDeclarationsActions.SignatureDataCleared());
      });
    });

    describe('onSubmit', () => {
      it('should navigate to the CandidateLicencePage if the form is valid', async () => {
        const { formGroup } = component;
        formGroup.addControl('insuranceCheckbox', new UntypedFormControl('', [Validators.requiredTrue]));
        formGroup.get('insuranceCheckbox').setValue(true);
        await component.onSubmit();
        expect(router.navigate).toHaveBeenCalledWith([TestFlowPageNames.CANDIDATE_LICENCE_PAGE]);
      });
      it('should dispatch the WaitingRoomValidationError action if a field is not valid', async () => {
        vi.useFakeTimers();
        try {
          const { formGroup } = component;
          formGroup.addControl('insuranceCheckbox', new UntypedFormControl('', [Validators.requiredTrue]));
          formGroup.get('insuranceCheckbox').setValue(false);
          component.onSubmit();
          await vi.advanceTimersByTimeAsync(0);
          expect(store$.dispatch).toHaveBeenCalledWith(WaitingRoomValidationError('insuranceCheckbox is blank'));
        } finally {
          vi.useRealTimers();
        }
      });
    });

    describe('isJournalDataInvalid', () => {
      const journalData: JournalData = {
        examiner: {
          staffNumber: 'real-staff-number',
        },
        testCentre: {
          centreId: 11223344,
          centreName: 'name',
          costCode: 'cost code',
        },
        testSlotAttributes: {
          slotId: 12123331,
          start: '2019-11-11',
          vehicleTypeCode: 'vehicl code',
          welshTest: true,
          specialNeeds: true,
          extendedTest: false,
        },
        candidate: {
          candidateName: {
            firstName: 'fname',
            secondName: 'sname',
          },
          driverNumber: 'real-driver-number',
        },
        applicationReference: {
          applicationId: 11223344141414,
          bookingSequence: 112,
          checkDigit: 11,
        },
      };

      it('should return true if no examiner staffnumber', () => {
        const result = component.isJournalDataInvalid({
          ...journalData,
          examiner: {
            staffNumber: '',
          },
        });
        expect(result).toEqual(true);
      });

      it('should return true if no candidate name & driver number', () => {
        const result = component.isJournalDataInvalid({
          ...journalData,
          candidate: {
            candidateName: {},
            driverNumber: '',
          },
        });
        expect(result).toEqual(true);
      });

      it('should return false if it has staff number and candidate name but no driver number', () => {
        const result = component.isJournalDataInvalid({
          ...journalData,
          candidate: {
            ...journalData.candidate,
            driverNumber: '',
          },
        });
        expect(result).toEqual(false);
      });

      it('should return false if it has staff number and driver number but no candidate name', () => {
        const result = component.isJournalDataInvalid({
          ...journalData,
          candidate: {
            ...journalData.candidate,
            driverNumber: '',
          },
        });
        expect(result).toEqual(false);
      });
    });
  });
});

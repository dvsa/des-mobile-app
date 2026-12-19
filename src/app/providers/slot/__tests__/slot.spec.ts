import { TestBed } from '@angular/core/testing';
import { cloneDeep } from 'lodash-es';
import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest';

import { TestSlotComponent } from '@components/test-slot/test-slot/test-slot';
import { ExaminerWorkSchedule, Gender, NonTestActivity, TestSlot, VehicleGearbox } from '@dvsa/mes-journal-schema';
import { Initiator } from '@dvsa/mes-test-schema/categories/common';
import { TestCategory } from '@dvsa/mes-test-schema/category-definitions/common/test-category';
import { Store, StoreModule } from '@ngrx/store';
import { SlotItem } from '@providers/slot-selector/slot-item';
import { DateTime, Duration } from '@shared/helpers/date-time';
import { SpecialNeedsCode } from '@shared/helpers/get-slot-type';
import { StoreModel } from '@shared/models/store.model';
import { AppConfigProviderMock } from '../../app-config/__mocks__/app-config.mock';
import { AppConfigProvider } from '../../app-config/app-config';
import { DateTimeProviderMock } from '../../date-time/__mocks__/date-time.mock';
import { DateTimeProvider } from '../../date-time/date-time';
import { SlotProvider } from '../slot';

const journalSlotsMissingDays = require('../__mocks__/journal-slots-missing-days-mock.json');

describe('SlotProvider', () => {
  let slotProvider: SlotProvider;
  let appConfigProvider: AppConfigProvider;
  let store$: Store<StoreModel>;

  const startTime = '2019-02-01T11:22:33+00:00';
  const mockSlot: TestSlot = {
    slotDetail: {
      slotId: 1001,
      start: startTime,
      duration: 57,
    },
    vehicleSlotTypeCode: 57,
    testCentre: {
      centreId: 54321,
      centreName: 'Example Test Centre',
      costCode: 'EXTC1',
    },
    booking: {
      candidate: {
        candidateId: 101,
        candidateName: {
          title: 'Miss',
          firstName: 'Florence',
          lastName: 'Pearson',
        },
        driverNumber: 'PEARS015220A99HC',
        gender: 'F',
        candidateAddress: {
          addressLine1: '1 Station Street',
          addressLine2: 'Someplace',
          addressLine3: 'Sometown',
          addressLine4: '',
          addressLine5: '',
          postcode: 'AB12 3CD',
        },
        primaryTelephone: '01234 567890',
        secondaryTelephone: '04321 098765',
        mobileTelephone: '07654 123456',
      },
      application: {
        applicationId: 1234567,
        bookingSequence: 3,
        checkDigit: 1,
        welshTest: false,
        extendedTest: false,
        meetingPlace: '',
        progressiveAccess: false,
        specialNeeds: 'Candidate has dyslexia',
        specialNeedsCode: SpecialNeedsCode.NONE,
        entitlementCheck: false,
        vehicleSeats: 5,
        vehicleHeight: 4,
        vehicleWidth: 3,
        vehicleLength: 2,
        testCategory: TestCategory.B,
        vehicleGearbox: 'Manual',
      },
      previousCancellation: ['Act of nature' as Initiator],
    },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [StoreModule.forRoot({})],
      providers: [
        {
          provide: AppConfigProvider,
          useClass: AppConfigProviderMock,
        },
        {
          provide: DateTimeProvider,
          useClass: DateTimeProviderMock,
        },
        SlotProvider,
      ],
    });

    store$ = TestBed.inject(Store);
    slotProvider = TestBed.inject(SlotProvider);
    appConfigProvider = TestBed.inject(AppConfigProvider);
    vi.spyOn(store$, 'dispatch').mockReturnValue(undefined);
  });

  describe('getRelevantSlots', () => {
    it('should return an empty object when given an empty slots object', () => {
      const result = slotProvider.getRelevantSlots({});
      expect(Object.keys(result).length).toBe(0);
    });
    it('should return a new object with the same keys and preserve value references (shallow copy)', () => {
      const arr: SlotItem[] = [] as SlotItem[];
      const slots: Record<string, SlotItem[]> = { '2021-01-01': arr, '2021-01-02': [] as SlotItem[] };
      const result = slotProvider.getRelevantSlots(slots);
      expect(result).not.toBe(slots);
      expect(Object.keys(result)).toEqual(Object.keys(slots));
      expect(result['2021-01-01']).toBe(arr);
      expect(result['2021-01-02']).toBe(slots['2021-01-02']);
    });
    it('should only copy own enumerable properties and ignore inherited properties', () => {
      const inheritedArr: SlotItem[] = [] as SlotItem[];
      const proto = { inherited: inheritedArr };
      const slots = Object.create(proto) as Record<string, SlotItem[]>;
      slots['2022-02-02'] = [] as SlotItem[];
      const result = slotProvider.getRelevantSlots(slots);
      expect((result as any).inherited).toBeUndefined();
      expect(result['2022-02-02']).toBe(slots['2022-02-02']);
    });
  });

  describe('detectSlotChanges', () => {
    const oldSlots = {
      '2019-01-21': [
        {
          component: TestSlotComponent,
          hasSlotChanged: false,
          hasSeenCandidateDetails: false,
          slotData: {
            slotDetail: {
              slotId: 1001,
              start: '2018-12-10T08:10:00+00:00',
              duration: 57,
            },
            vehicleSlotType: 'B',
            testCentre: {
              centreId: 54321,
              centreName: 'Example Test Centre',
              costCode: 'EXTC1',
            },
            booking: {
              candidate: {
                candidateId: 101,
                age: 17,
                candidateName: {
                  title: 'Miss',
                  firstName: 'Florence',
                  lastName: 'Pearson',
                },
                driverNumber: 'PEARS015220A99HC',
                gender: 'F' as Gender,
                candidateAddress: {
                  addressLine1: '1 Station Street',
                  addressLine2: 'Someplace',
                  addressLine3: 'Sometown',
                  addressLine4: '',
                  addressLine5: '',
                  postcode: 'AB12 3CD',
                },
                primaryTelephone: '01234 567890',
                secondaryTelephone: '04321 098765',
                mobileTelephone: '07654 123456',
              },
              application: {
                applicationId: 1234567,
                bookingSequence: 3,
                checkDigit: 1,
                welshTest: false,
                extendedTest: false,
                meetingPlace: '',
                progressiveAccess: false,
                specialNeeds: 'Candidate has dyslexia',
                entitlementCheck: false,
                testCategory: TestCategory.B,
                vehicleGearbox: 'Manual' as VehicleGearbox,
              },
              previousCancellation: ['Act of nature' as Initiator],
            },
          } as TestSlot,
        } as SlotItem,
        {
          component: TestSlotComponent,
          hasSlotChanged: false,
          hasSeenCandidateDetails: false,
          slotData: {
            slotDetail: {
              slotId: 1002,
              start: '2018-12-10T10:14:00+00:00',
              duration: 57,
            },
            vehicleSlotType: 'B',
            testCentre: {
              centreId: 54321,
              centreName: 'Example Test Centre',
              costCode: 'EXTC1',
            },
            booking: {
              candidate: {
                candidateId: 102,
                age: 22,
                candidateName: {
                  title: 'Mr',
                  firstName: 'Kamil',
                  lastName: 'Zielinski',
                },
                driverNumber: 'ZIELI965220A99HC',
                gender: 'M' as Gender,
                candidateAddress: {
                  addressLine1: '10 High Street',
                  addressLine2: 'Someplace',
                  addressLine3: 'Sometown',
                  addressLine4: '',
                  addressLine5: '',
                  postcode: 'AB34 5CD',
                },
                primaryTelephone: '01234 567890',
                mobileTelephone: '07654 123456',
              },
              application: {
                applicationId: 1234568,
                bookingSequence: 1,
                checkDigit: 4,
                welshTest: false,
                extendedTest: false,
                meetingPlace: '',
                progressiveAccess: false,
                specialNeeds: '',
                entitlementCheck: false,
                testCategory: TestCategory.B,
                vehicleGearbox: 'Manual' as VehicleGearbox,
              },
            },
          } as TestSlot,
        } as SlotItem,
      ] as SlotItem[],
    };

    const oldNonTestActivities = [
      {
        slotDetail: {
          slotId: 1003,
          start: '2018-12-10T09:07:00+01:00',
          duration: 57,
        },
        activityCode: '091',
        activityDescription: 'Travel period to detached TC and/or outstation',
        testCentre: {
          centreId: 54321,
          centreName: 'Example Test Centre',
          costCode: 'EXTC',
        },
      },
    ] satisfies NonTestActivity[];

    const newJournal = {
      testSlots: cloneDeep(oldSlots['2019-01-21'].map((slot) => slot.slotData)),
      nonTestActivities: cloneDeep(oldNonTestActivities),
      personalCommitments: [],
    } satisfies ExaminerWorkSchedule;

    describe('when there are no slots in the new journal', () => {
      it('should return a blank array', () => {
        const result = slotProvider.detectSlotChanges({}, {});
        expect(result.length).toBe(0);
      });
    });

    describe('when the new slots match the old slots exactly', () => {
      it('should produce the new slot items indicating there was no change', () => {
        const tempOldSlots = cloneDeep(oldSlots);
        const tempNewJournal = cloneDeep(newJournal);
        const result = slotProvider.detectSlotChanges(tempOldSlots, tempNewJournal);
        expect(result.length).toBe(3);
        expect(result[0].hasSlotChanged).toBe(false);
        expect(result[1].hasSlotChanged).toBe(false);
        expect(result[2].hasSlotChanged).toBe(false);
      });
    });

    describe('when one of the new slots differ from the old slots', () => {
      it('should produce the new slot items indicating there was a change', () => {
        const tempOldSlots = cloneDeep(oldSlots);
        const tempNewJournal = cloneDeep(newJournal);
        (tempNewJournal.testSlots[0] as TestSlot).booking.candidate.driverNumber = 'NEWDRIVERNUMBER';
        const result = slotProvider.detectSlotChanges(tempOldSlots, tempNewJournal);
        expect(result.length).toBe(3);
        expect(result[0].hasSlotChanged).toBe(true);
        expect(result[1].hasSlotChanged).toBe(false);
        expect(result[2].hasSlotChanged).toBe(false);
      });
    });

    describe('when several of the slots differ from the old slots', () => {
      it('should produce new slot items indicating which slots changed', () => {
        const tempOldSlots = cloneDeep(oldSlots);
        const tempNewJournal = cloneDeep(newJournal);
        (tempNewJournal.testSlots[0] as TestSlot).booking.candidate.driverNumber = 'NEWDRIVERNUMBER';
        (tempNewJournal.testSlots[1] as TestSlot).booking.application.welshTest = true;
        const result = slotProvider.detectSlotChanges(tempOldSlots, tempNewJournal);
        expect(result.length).toBe(3);
        expect(result[0].hasSlotChanged).toBe(true);
        expect(result[1].hasSlotChanged).toBe(false);
        expect(result[2].hasSlotChanged).toBe(true);
      });
    });

    describe('when the journal payload contains nonTestActivities', () => {
      it('should mix them into the TestSlots such that they appear in date order', () => {
        const result = slotProvider.detectSlotChanges(oldSlots, newJournal);
        expect((result[1].slotData as NonTestActivity).activityCode).toBe('091');
      });
    });
  });

  describe('getSlotDate', () => {
    it('should return the correct date YYYY-MM-DD', () => {
      const slot = {
        slotData: {
          slotDetail: {
            start: '2019-01-21T08:10:00+00:00',
          },
        },
        hasSlotChanged: false,
        hasSeenCandidateDetails: false,
      };

      const result = slotProvider.getSlotDate(slot);

      expect(result).toBe('2019-01-21');
    });
  });

  describe('extendWithEmptyDays', () => {
    it('should have all days of the week', () => {
      const slotsWithEmptyDays = slotProvider.extendWithEmptyDays(journalSlotsMissingDays);

      const numberOfDays = Object.keys(slotsWithEmptyDays).length;

      expect(numberOfDays).toBe(7);
    });
    it('should generate consecutive date keys for configured number of days starting from today', () => {
      const getAppConfigSpy = vi.fn();
      (appConfigProvider as any).getAppConfig = getAppConfigSpy;
      getAppConfigSpy.mockReturnValue({ journal: { numberOfDaysToView: 3 } });

      const result = slotProvider.extendWithEmptyDays({});
      expect(Object.keys(result)).toEqual(['2019-02-01', '2019-02-02', '2019-02-03']);
    });
    it('should preserve provided slot arrays for dates within the generated days', () => {
      const getAppConfigSpy = vi.fn();
      (appConfigProvider as any).getAppConfig = getAppConfigSpy;
      getAppConfigSpy.mockReturnValue({ journal: { numberOfDaysToView: 3 } });

      const existingSlotArray: SlotItem[] = [{} as SlotItem];
      const slots: Record<string, SlotItem[]> = {
        '2019-02-02': existingSlotArray,
      };

      const result = slotProvider.extendWithEmptyDays(slots);

      expect(result['2019-02-02']).toBe(existingSlotArray);
      expect(Object.keys(result)).toContain('2019-02-01');
      expect(Object.keys(result)).toContain('2019-02-02');
    });
    it('should return only the original slots when numberOfDaysToView is zero', () => {
      const getAppConfigSpy = vi.fn();
      (appConfigProvider as any).getAppConfig = getAppConfigSpy;
      getAppConfigSpy.mockReturnValue({ journal: { numberOfDaysToView: 0 } });
      const slots: Record<string, SlotItem[]> = {
        '2020-01-01': [{} as SlotItem],
      };

      const result = slotProvider.extendWithEmptyDays(slots);

      expect(Object.keys(result)).toEqual(Object.keys(slots));
      expect(result['2020-01-01']).toBe(slots['2020-01-01']);
    });
    it('should not mutate the original slots object when extending with empty days', () => {
      const getAppConfigSpy = vi.fn();
      (appConfigProvider as any).getAppConfig = getAppConfigSpy;
      getAppConfigSpy.mockReturnValue({ journal: { numberOfDaysToView: 3 } });

      const originalSlots: Record<string, SlotItem[]> = {
        '2019-02-02': [{} as SlotItem],
      };
      const originalClone = JSON.stringify(originalSlots);

      slotProvider.extendWithEmptyDays(originalSlots);

      expect(JSON.stringify(originalSlots)).toEqual(originalClone);
    });
  });

  describe('isIndicatorNeededForSlot', () => {
    it('should return true if specialNeeds is a non-blank string', () => {
      expect(slotProvider.isIndicatorNeededForSlot({ booking: { application: { specialNeeds: 'A' } } })).toBe(true);
    });
    it('should return false if specialNeeds is blank (entitlementCheck is false, slotType is Standard)', () => {
      const slot = {
        booking: {
          application: {
            specialNeeds: '',
            entitlementCheck: false,
            specialNeedsCode: SpecialNeedsCode.NONE,
          },
        },
      } as TestSlot;
      expect(slotProvider.isIndicatorNeededForSlot(slot)).toBe(false);
    });
    it('should return false if specialNeeds is missing', () => {
      const slot = {
        booking: {
          application: undefined,
        },
      } as TestSlot;
      expect(slotProvider.isIndicatorNeededForSlot(slot)).toBe(false);
    });
    it('should return true if entitlementCheck is true (specialNeeds is blank, slotType is Standard)', () => {
      const slot = {
        booking: {
          application: {
            specialNeeds: '',
            entitlementCheck: true,
            specialNeedsCode: SpecialNeedsCode.NONE,
          },
        },
      } as TestSlot;
      expect(slotProvider.isIndicatorNeededForSlot(slot)).toBe(true);
    });
    it('should return false if entitlementCheck is missing (specialNeeds is blank, slotType is Standard)', () => {
      const slot = {
        booking: {
          application: {
            specialNeeds: '',
            entitlementCheck: undefined,
            specialNeedsCode: SpecialNeedsCode.NONE,
          },
        },
      } as TestSlot;
      expect(slotProvider.isIndicatorNeededForSlot(slot)).toBe(false);
    });
    it('should return false if entitlementCheck is false (specialNeeds is blank, slotType is Standard)', () => {
      const slot = {
        booking: {
          application: {
            specialNeeds: '',
            entitlementCheck: false,
            specialNeedsCode: SpecialNeedsCode.NONE,
          },
        },
      } as TestSlot;
      expect(slotProvider.isIndicatorNeededForSlot(slot)).toBe(false);
    });
    it('should return true if slotType is not Standard (specialNeeds is blank, entitlementCheck is false)', () => {
      const slot = {
        booking: {
          application: {
            specialNeeds: '',
            entitlementCheck: false,
            specialNeedsCode: SpecialNeedsCode.EXTRA,
          },
        },
      } as TestSlot;
      expect(slotProvider.isIndicatorNeededForSlot(slot)).toBe(true);
    });
    it('should return false if slotType is Standard (specialNeeds is blank, entitlementCheck is false )', () => {
      const slot = {
        booking: {
          application: {
            specialNeeds: '',
            entitlementCheck: false,
            specialNeedsCode: SpecialNeedsCode.NONE,
          },
        },
      } as TestSlot;
      expect(slotProvider.isIndicatorNeededForSlot(slot)).toBe(false);
    });
  });

  describe('canViewCandidateDetails', () => {
    const createSlot = (start: string, application = {}) =>
      ({
        slotDetail: { start },
        booking: {
          application: {
            specialNeeds: '',
            specialNeedsCode: SpecialNeedsCode.NONE,
            entitlementCheck: false,
            categoryEntitlementCheck: false,
            ...application,
          },
        },
      }) as TestSlot;

    it('should allow viewing details for slots requiring an indicator regardless of date', () => {
      vi.spyOn(slotProvider, 'getLatestViewableSlotDateTime').mockReturnValue(new Date('2025-01-02T00:00:00'));

      expect(slotProvider.canViewCandidateDetails(createSlot('2025-01-10T11:00:00', { entitlementCheck: true }))).toBe(
        true
      );
    });

    it('should allow viewing details for slots with a fit marker regardless of date', () => {
      vi.spyOn(slotProvider, 'getLatestViewableSlotDateTime').mockReturnValue(new Date('2025-01-02T00:00:00'));

      expect(slotProvider.canViewCandidateDetails(createSlot('2025-01-10T11:00:00', { fitMarker: true }))).toBe(true);
    });

    it('should allow viewing details for slots on the latest viewable date', () => {
      vi.spyOn(slotProvider, 'getLatestViewableSlotDateTime').mockReturnValue(new Date('2025-01-02T00:00:00'));

      expect(slotProvider.canViewCandidateDetails(createSlot('2025-01-02T23:59:00'))).toBe(true);
    });

    it('should allow viewing details for slots before the latest viewable date', () => {
      vi.spyOn(slotProvider, 'getLatestViewableSlotDateTime').mockReturnValue(new Date('2025-01-02T00:00:00'));

      expect(slotProvider.canViewCandidateDetails(createSlot('2025-01-01T11:00:00'))).toBe(true);
    });

    it('should not allow viewing details for slots after the latest viewable date', () => {
      vi.spyOn(slotProvider, 'getLatestViewableSlotDateTime').mockReturnValue(new Date('2025-01-02T00:00:00'));

      expect(slotProvider.canViewCandidateDetails(createSlot('2025-01-03T00:00:00'))).toBe(false);
    });
  });

  describe('isAdditionalNeedsSlot', () => {
    it('should return true if there is a non-empty special needs string', () => {
      expect(slotProvider.isAdditionalNeedsSlot({ booking: { application: { specialNeeds: 'A' } } })).toBe(true);
    });
    it('should return false if special needs is an empty string', () => {
      expect(slotProvider.isAdditionalNeedsSlot({ booking: { application: { specialNeeds: '' } } })).toBe(false);
    });
    it('should return false if special needs is null', () => {
      expect(slotProvider.isAdditionalNeedsSlot({ booking: { application: { specialNeeds: null } } })).toBe(false);
    });
  });

  describe('canStartTest', () => {
    let getAppConfigSpy: Mock;
    beforeEach(() => {
      getAppConfigSpy = vi.fn();
      appConfigProvider.getAppConfig = getAppConfigSpy;
    });
    it('should disallow the test when there are no permissions', () => {
      getAppConfigSpy.mockReturnValue({ journal: { testPermissionPeriods: [] } });
      expect(slotProvider.canStartTest(mockSlot)).toBe(false);
    });
    it('should disallow the test when there are only permissions for other test categories', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.C,
              from: '2019-01-01',
              to: null,
            },
          ],
        },
      });
      expect(slotProvider.canStartTest(mockSlot)).toBe(false);
    });
    it('should disallow the test when there are permissions for the category which have expired', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.B,
              from: '2019-01-01',
              to: '2019-01-20',
            },
          ],
        },
      });
      expect(slotProvider.canStartTest(mockSlot)).toBe(false);
    });
    it('should allow the test when there are multiple expired ranges and a subsequent valid range', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.B,
              from: '2018-01-01',
              to: '2018-03-01',
            },
            {
              testCategory: TestCategory.B,
              from: '2018-05-01',
              to: '2018-07-01',
            },
            {
              testCategory: TestCategory.B,
              from: '2019-01-01',
              to: '2019-02-01',
            },
          ],
        },
      });
      expect(slotProvider.canStartTest(mockSlot)).toBe(true);
    });
    it('should allow the test when there is a permission range including the slot date', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.B,
              from: '2019-01-01',
              to: '2019-02-02',
            },
          ],
        },
      });
      expect(slotProvider.canStartTest(mockSlot)).toBe(true);
    });
    it('should allow the test when there is a permission range starting on the slot date', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.B,
              from: '2019-02-01',
              to: '2019-02-20',
            },
          ],
        },
      });
      expect(slotProvider.canStartTest(mockSlot)).toBe(true);
    });
    it('should allow the test when there is a permission range ending on the slot date', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.B,
              from: '2019-01-20',
              to: '2019-02-01',
            },
          ],
        },
      });
      expect(slotProvider.canStartTest(mockSlot)).toBe(true);
    });
    it('should allow the test when there is a permission range for the slot date only', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.B,
              from: '2019-02-01',
              to: '2019-02-01',
            },
          ],
        },
      });
      expect(slotProvider.canStartTest(mockSlot)).toBe(true);
    });
    it('should allow the test when there is a non-date bounded permission range', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.B,
              from: '2019-02-01',
              to: null,
            },
          ],
        },
      });
      expect(slotProvider.canStartTest(mockSlot)).toBe(true);
    });
    it('should disallow starting of tests that arent today', () => {
      getAppConfigSpy.mockReturnValue({
        journal: {
          testPermissionPeriods: [
            {
              testCategory: TestCategory.B,
              from: '2019-01-01',
              to: null,
            },
          ],
        },
      });
      const futureSlot = cloneDeep(mockSlot);
      futureSlot.slotDetail.start = DateTime.at(startTime).add(1, Duration.DAY).format('YYYY-MM-DDTHH:mm:ss+00:00');
      expect(slotProvider.canStartTest(futureSlot)).toEqual(false);
    });
  });

  describe('dateDiffInDays', () => {
    it('should return 0 days as the date is the same as the periodDate', () => {
      const date: Date = new Date('2019-01-10');
      const periodDate: Date = new Date('2019-01-10');
      expect(slotProvider.dateDiffInDays(date, periodDate)).toEqual(0);
    });

    it('should return 3 days difference between the date and the periodDate', () => {
      const date: Date = new Date('2019-01-07');
      const periodDate: Date = new Date('2019-01-10');
      expect(slotProvider.dateDiffInDays(date, periodDate)).toEqual(3);
    });
  });
});

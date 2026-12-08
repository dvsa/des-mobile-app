import { Injectable } from '@angular/core';
import { ExaminerWorkSchedule, NonTestActivity, PersonalCommitment, TestSlot } from '@dvsa/mes-journal-schema';
import { TestCategory } from '@dvsa/mes-test-schema/category-definitions/common/test-category';
import { Store } from '@ngrx/store';
import { DateTime, Duration } from '@shared/helpers/date-time';
import { getSlotType } from '@shared/helpers/get-slot-type';
import { SlotTypes } from '@shared/models/slot-types';
import { StoreModel } from '@shared/models/store.model';
import DeepDiff from 'deep-diff';
import { flatten, get, groupBy, isEmpty, isNil, times } from 'lodash-es';
import { AppConfigProvider } from '../app-config/app-config';
import { ExaminerRole } from '../app-config/constants/examiner-role.constants';
import { DateTimeProvider } from '../date-time/date-time';
import { SlotItem } from '../slot-selector/slot-item';
import { SlotHasChanged } from './slot.actions';

const MS_PER_DAY: number = 1000 * 60 * 60 * 24;

@Injectable({
  providedIn: 'root',
})
export class SlotProvider {
  constructor(
    private store$: Store<StoreModel>,
    public appConfigProvider: AppConfigProvider,
    private dateTimeProvider: DateTimeProvider
  ) {}

  detectSlotChanges(slots: { [k: string]: SlotItem[] }, newJournal: ExaminerWorkSchedule): SlotItem[] {
    const newSlots = flatten([newJournal.testSlots || [], newJournal.nonTestActivities || []]);

    const oldJournalSlots: SlotItem[] = flatten(Object.values(slots));

    return newSlots
      .sort((slotA, slotB) => (slotA.slotDetail.start < slotB.slotDetail.start ? -1 : 1))
      .map((newSlot) => {
        const newSlotId = newSlot.slotDetail.slotId;

        const replacedJournalSlot = oldJournalSlots.find((oldSlot) => oldSlot.slotData.slotDetail.slotId === newSlotId);

        let differenceFound = false;
        let hasSeenCandidateDetails = false;

        if (replacedJournalSlot) {
          differenceFound = replacedJournalSlot.hasSlotChanged;
          hasSeenCandidateDetails = replacedJournalSlot.hasSeenCandidateDetails;

          const differenceToSlot = DeepDiff(replacedJournalSlot.slotData, newSlot);

          // 'E' - indicated a property was edited
          if (Array.isArray(differenceToSlot) && differenceToSlot.some((change) => change.kind === 'E')) {
            this.store$.dispatch(SlotHasChanged(newSlotId));
            differenceFound = true;
          }
        }

        let personalCommitment: PersonalCommitment[] = null;
        if (!isEmpty(newJournal.personalCommitments)) {
          personalCommitment = newJournal.personalCommitments.filter(
            (commitment) => Number(commitment.slotId) === Number(newSlotId)
          );
        }

        // add personalCommitment information to SlotItem, component and activityCode set to null
        // as they are not constructed at this stage.
        return new SlotItem(newSlot, differenceFound, hasSeenCandidateDetails, null, null, personalCommitment);
      });
  }

  /**
   * Extends the journal with empty days when there were no slots defined in the next 7 days
   * @param slots Journal slots
   * @returns Slots with additional empty days
   */
  extendWithEmptyDays = (slots: { [k: string]: SlotItem[] }): { [k: string]: SlotItem[] } => {
    const { numberOfDaysToView } = this.appConfigProvider.getAppConfig().journal;

    const days = times(numberOfDaysToView, (d: number): string =>
      this.dateTimeProvider.now().add(d, Duration.DAY).format('YYYY-MM-DD')
    );
    const emptyDays = Object.fromEntries(days.map((day) => [day, [] as SlotItem[]]));

    return {
      ...emptyDays,
      ...slots,
    };
  };

  /**
   * @param slots Journal slots
   * @returns Only the relevant slots
   */
  getRelevantSlots = (slots: Record<string, SlotItem[]>): Record<string, SlotItem[]> => {
    return Object.keys(slots).reduce(
      (acc, date) => {
        acc[date] = slots[date];
        return acc;
      },
      {} as Record<string, SlotItem[]>
    );
  };

  getSlotDate = (slot: SlotItem): string => DateTime.at(slot.slotData.slotDetail.start).format('YYYY-MM-DD');

  canStartTest(testSlot: TestSlot): boolean {
    const { testPermissionPeriods } = this.appConfigProvider.getAppConfig().journal;
    const testCategory = get(testSlot, 'booking.application.testCategory');
    const startDate = new DateTime(testSlot.slotDetail.start);
    const slotStartDate: Date = new Date(testSlot.slotDetail.start);

    if (!testCategory || startDate.daysDiff(this.dateTimeProvider.now()) < 0) {
      return false;
    }

    const periodsPermittingStart = testPermissionPeriods.filter((period) => {
      const slotHasPeriodStartCriteria: boolean = this.hasPeriodStartCriteria(slotStartDate, period.from);
      const slotHasPeriodEndCriteria: boolean = this.hasPeriodEndCriteria(slotStartDate, period.to);
      return period.testCategory === testCategory && slotHasPeriodStartCriteria && slotHasPeriodEndCriteria;
    });
    return periodsPermittingStart.length > 0 || this.appConfigProvider.getAppConfig().role === ExaminerRole.DLG;
  }

  public dateDiffInDays = (startDate: Date, periodDate: Date): number => {
    // Discard the time and time-zone information.
    const utc1: number = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const utc2: number = Date.UTC(periodDate.getFullYear(), periodDate.getMonth(), periodDate.getDate());
    return Math.floor((utc2 - utc1) / MS_PER_DAY);
  };

  private hasPeriodStartCriteria = (slotDate: Date, periodFrom: string): boolean => {
    return this.dateDiffInDays(slotDate, new Date(periodFrom)) <= 0;
  };

  private hasPeriodEndCriteria = (slotDate: Date, periodTo: string): boolean => {
    if (!periodTo) {
      return true;
    }
    return this.dateDiffInDays(slotDate, new Date(periodTo)) >= 0;
  };

  public getRelevantSlotItemsByDate = (slotItems: SlotItem[]): { [date: string]: SlotItem[] } => {
    let slotItemsByDate: { [date: string]: SlotItem[] };
    slotItemsByDate = groupBy(slotItems, this.getSlotDate);
    slotItemsByDate = this.extendWithEmptyDays(slotItemsByDate);
    slotItemsByDate = this.getRelevantSlots(slotItemsByDate);
    return slotItemsByDate;
  };

  public isTestCentreJournalADIBooking(slot: TestSlot | NonTestActivity, isTeamJournal = false): boolean {
    const aDICats: TestCategory[] = [TestCategory.ADI2, TestCategory.ADI3, TestCategory.SC];
    const testCategory: TestCategory = get(slot, 'booking.application.testCategory', null) as TestCategory;
    return aDICats.includes(testCategory) && isTeamJournal;
  }

  canViewCandidateDetails(slot: TestSlot): boolean {
    if (this.isIndicatorNeededForSlot(slot) || slot.booking.application.fitMarker) {
      return true;
    }
    const slotStart = new DateTime(slot.slotDetail.start).moment.startOf('day');

    const maxViewStart = new DateTime(this.getLatestViewableSlotDateTime()).moment.startOf('day');

    return slotStart.isSameOrBefore(maxViewStart);
  }

  isIndicatorNeededForSlot(slot: TestSlot): boolean {
    const additionalNeeds: boolean = this.isAdditionalNeedsSlot(slot);
    const checkNeeded: boolean = slot?.booking?.application?.entitlementCheck || false;
    const categoryCheckNeeded: boolean = slot?.booking?.application?.categoryEntitlementCheck || false;
    const nonStandardTest: boolean = getSlotType(slot) !== SlotTypes.STANDARD_TEST;

    return additionalNeeds || checkNeeded || categoryCheckNeeded || nonStandardTest;
  }

  isAdditionalNeedsSlot(slot: TestSlot): boolean {
    const additionalNeeds = get(slot, 'booking.application.specialNeeds', '');
    return !isNil(additionalNeeds) && additionalNeeds.length > 0;
  }

  getLatestViewableSlotDateTime(): Date {
    const today = new DateTime().moment;
    // add 3 days if current day is friday, 2 if saturday, else add 1
    let daysToAdd: number;

    if (today.isoWeekday() === 5) {
      daysToAdd = 3;
    } else {
      daysToAdd = today.isoWeekday() === 6 ? 2 : 1;
    }
    return new DateTime().moment.add(daysToAdd, 'days').startOf('day').toDate();
  }
}

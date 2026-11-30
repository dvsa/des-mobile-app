import { Component, Input, OnInit } from '@angular/core';
import { Style } from '@capacitor/status-bar';
import { EmojiBlockDirective } from '@directives/emoji-block.directive';
import { InputRestrictionNumbersDirective } from '@directives/input-restriction-numbers.directive';
import { PasteSanitiserDirective } from '@directives/paste-sanitiser';
import { CategoryCode } from '@dvsa/mes-test-schema/categories/common';
import { TestCategory } from '@dvsa/mes-test-schema/category-definitions/common/test-category';
import {
  IonButton,
  IonButtons,
  IonCol,
  IonContent,
  IonGrid,
  IonHeader,
  IonIcon,
  IonLabel,
  IonRow,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { Store, select } from '@ngrx/store';
import { AccessibilityService, ToolbarColourMode } from '@providers/accessibility/accessibility.service';
import { ReversingDistancesProvider } from '@providers/reversing-distances/reversing-distances';
import { VehicleDetailsByCategoryProvider } from '@providers/vehicle-details-by-category/vehicle-details-by-category';
import { StoreModel } from '@shared/models/store.model';
import { getTestCategory } from '@store//tests/category/category.reducer';
import { getCurrentTest } from '@store//tests/tests.selector';
import { getTests } from '@store/tests/tests.reducer';
import { Observable, Subscription, merge } from 'rxjs';
import { tap } from 'rxjs/operators';
import { ReverseDiagramLengthChanged, ReverseDiagramWidthChanged } from './reverse-diagram-modal.actions';

interface ReverseDiagramPageState {
  vehicleLength$: Observable<number>;
  vehicleWidth$: Observable<number>;
  category$: Observable<CategoryCode>;
}

type OnCloseFunc = () => void;

@Component({
  selector: 'reverse-diagram-modal',
  templateUrl: 'reverse-diagram-modal.html',
  styleUrls: ['reverse-diagram-modal.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonIcon,
    IonLabel,
    IonTitle,
    IonContent,
    IonGrid,
    IonRow,
    IonCol,
    IonText,
    InputRestrictionNumbersDirective,
    EmojiBlockDirective,
    PasteSanitiserDirective,
  ],
})
export class ReverseDiagramPage implements OnInit {
  @Input()
  vehicleLength: number;

  @Input()
  onClose: OnCloseFunc;

  @Input()
  vehicleWidth: number;

  @Input()
  isPracticeMode: boolean;

  oldWidth: number;
  oldLength: number;

  componentState: ReverseDiagramPageState;
  subscription: Subscription;
  catSubscription: Subscription;
  merged$: Observable<number | CategoryCode>;
  reversingLengthStart: number;
  reversingLengthMiddle: number;
  reversingWidth: number;
  multiplierText: string;
  category: TestCategory;

  constructor(
    public store$: Store<StoreModel>,
    public accessibilityService: AccessibilityService,
    public reversingDistancesProvider: ReversingDistancesProvider,
    public vehicleDetailsProvider: VehicleDetailsByCategoryProvider
  ) {}

  ngOnInit(): void {
    const currentTest$ = this.store$.pipe(select(getTests), select(getCurrentTest));

    this.catSubscription = currentTest$.pipe(select(getTestCategory)).subscribe((value) => {
      const category = value as TestCategory;
      if (!category) {
        return;
      }

      const vehicleDetails = this.vehicleDetailsProvider.getVehicleDetailsByCategoryCode(category);
      this.componentState = {
        vehicleLength$: currentTest$.pipe(select(vehicleDetails.vehicleDetails), select(vehicleDetails.vehicleLength)),
        vehicleWidth$: currentTest$.pipe(select(vehicleDetails.vehicleDetails), select(vehicleDetails.vehicleWidth)),
        category$: currentTest$.pipe(select(getTestCategory)),
      };

      const { vehicleLength$, vehicleWidth$, category$ } = this.componentState;
      this.merged$ = merge(
        vehicleLength$.pipe(
          tap((val) => {
            this.vehicleLength = val;
            this.oldLength = val;
          })
        ),
        vehicleWidth$.pipe(
          tap((val) => {
            this.vehicleWidth = val;
            this.oldWidth = val;
          })
        ),
        category$.pipe(tap((val) => (this.category = val as TestCategory)))
      );
    });
  }

  getReversingDiagramLabel = (): string => {
    switch (this.category) {
      case TestCategory.BE:
      case TestCategory.CEM:
      case TestCategory.C1EM:
      case TestCategory.DEM:
      case TestCategory.D1EM:
        return 'articulated';
      case TestCategory.CM:
      case TestCategory.C1M:
      case TestCategory.DM:
      case TestCategory.D1M:
        return 'rigid';
      default:
        return 'rigid';
    }
  };

  calculateReversingLengths(vehicleLength: number): void {
    const vehicleDetails = {
      vehicleLength,
      vehicleWidth: this.vehicleWidth,
    };

    const reversingLengths = this.reversingDistancesProvider.getDistanceLength(vehicleDetails, this.category);
    this.reversingLengthStart = reversingLengths.startDistance;
    this.reversingLengthMiddle = reversingLengths.middleDistance;
    this.vehicleLength = vehicleLength;
  }

  calculateReversingWidth(vehicleWidth: number): void {
    const vehicleDetails = {
      vehicleWidth,
      vehicleLength: this.vehicleLength,
    };

    this.reversingWidth = this.reversingDistancesProvider.getDistanceWidth(vehicleDetails, this.category);
    this.vehicleWidth = vehicleWidth;
  }

  calculateAtoBMultiplierText() {
    switch (this.category) {
      case TestCategory.CM:
      case TestCategory.C1M:
      case TestCategory.DM:
      case TestCategory.D1M:
        return (this.multiplierText = '1 1/2');
      default:
        return (this.multiplierText = '2');
    }
  }

  ionViewWillEnter(): boolean {
    if (this.merged$) {
      this.subscription = this.merged$.subscribe();
      this.calculateReversingLengths(this.vehicleLength);
      this.calculateReversingWidth(this.vehicleWidth);
      this.calculateAtoBMultiplierText();
    }

    return true;
  }

  ionViewDidLeave(): void {
    this.subscription?.unsubscribe();
    this.catSubscription?.unsubscribe();
  }

  async closeModal() {
    if (this.isPracticeMode) {
      await this.accessibilityService.configureStatusBar(Style.Light, ToolbarColourMode.PRACTICE);
    }
    await this.onClose();
  }

  onLengthKeyup(vehicleLength: number): void {
    this.calculateReversingLengths(vehicleLength);
  }

  onLengthChange(): void {
    this.store$.dispatch(ReverseDiagramLengthChanged(this.oldLength, this.vehicleLength));
    this.oldLength = this.vehicleLength;
  }

  onWidthKeyup(vehicleWidth: number): void {
    this.calculateReversingWidth(vehicleWidth);
  }

  onWidthChange(): void {
    this.store$.dispatch(ReverseDiagramWidthChanged(this.oldWidth, this.vehicleWidth));
    this.oldWidth = this.vehicleWidth;
  }
}

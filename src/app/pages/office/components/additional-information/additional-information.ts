import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { EmojiBlockDirective } from '@directives/emoji-block.directive';
import { PasteSanitiserDirective } from '@directives/paste-sanitiser';
import { IonCol, IonRow } from '@ionic/angular';

@Component({
  selector: 'additional-information',
  templateUrl: 'additional-information.html',
  styleUrls: ['additional-information.scss'],
  imports: [IonRow, FormsModule, ReactiveFormsModule, IonCol, EmojiBlockDirective, PasteSanitiserDirective],
})
export class AdditionalInformationComponent implements OnChanges {
  @Input()
  display: boolean;

  @Input()
  outcome: string;

  @Input()
  isMandatory: boolean;

  @Input()
  additionalInformation: string;

  @Input()
  shouldShowSeparator = true;

  @Input()
  formGroup: UntypedFormGroup;

  @Output()
  additionalInformationChange = new EventEmitter<string>();

  formControl: UntypedFormControl;
  static readonly fieldName: string = 'additionalInformation';

  ngOnChanges(): void {
    if (!this.formControl) {
      this.formControl = new UntypedFormControl(null);
      this.formGroup.addControl(AdditionalInformationComponent.fieldName, this.formControl);
    }
    this.formControl.setValidators(this.isMandatory ? [Validators.required] : []);
    this.formControl.patchValue(this.additionalInformation);
  }

  get invalid(): boolean {
    return !this.formControl.valid && this.formControl.dirty;
  }

  additionalInformationChanged(additionalInformation: string): void {
    this.additionalInformationChange.emit(additionalInformation);
  }
}

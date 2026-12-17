import { Component, Input, model } from '@angular/core';

@Component({
  selector: 'tab',
  templateUrl: 'tab.html',
  styleUrls: ['tab.scss'],
})
export class TabComponent {
  @Input('tabTitle') title: string;
  active = model(false);
}

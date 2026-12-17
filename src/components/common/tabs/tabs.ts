import { Component, EventEmitter, Output, contentChildren, effect } from '@angular/core';

import { IonText } from '@ionic/angular';
import { transformStringForID } from '@shared/helpers/transform-string-for-id';
import { TabComponent } from '../tab/tab';

@Component({
  selector: 'tabs',
  templateUrl: 'tabs.html',
  styleUrls: ['tabs.scss'],
  imports: [IonText],
})
export class TabsComponent {
  tabs = contentChildren(TabComponent);

  @Output()
  tabChanged = new EventEmitter<TabComponent>();

  protected readonly transformStringForID = transformStringForID;

  constructor() {
    effect(() => {
      const tabs = this.tabs();
      if (tabs.length > 0 && !tabs.some((tab) => tab.active())) {
        this.selectTab(tabs[0]);
      }
    });
  }

  selectTab(selectedTab: TabComponent, emitEvent = false): void {
    this.tabs().forEach((tab) => {
      tab.active.set(false);
    });

    selectedTab.active.set(true);

    if (emitEvent) {
      this.tabChanged.emit(selectedTab);
    }
  }
}

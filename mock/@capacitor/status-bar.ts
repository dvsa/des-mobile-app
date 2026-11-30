export const StatusBar = {
  async setStyle(opts: StyleOptions): Promise<void> {
    return Promise.resolve();
  },

  async setBackgroundColor(opts: BackgroundColorOptions): Promise<void> {
    return Promise.resolve();
  },

  async hide(opts?: AnimationOptions): Promise<void> {
    return Promise.resolve();
  },

  async show(opts?: AnimationOptions): Promise<void> {
    return Promise.resolve();
  },
};
export enum Style {
  Dark = 'DARK',
  Light = 'LIGHT',
}

export enum Animation {
  None = 'NONE',
}

interface StyleOptions {
  style: Style;
}

interface BackgroundColorOptions {
  color: string;
}

interface AnimationOptions {
  animation: Animation;
}

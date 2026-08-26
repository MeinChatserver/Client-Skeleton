import { ApplicationRef, ComponentRef, createComponent, EnvironmentInjector, Type } from '@angular/core';
import { registerCustomElements } from './Components/Elements';

export interface FrameConfig {
  id: string;
  title?: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
  resizable?: boolean;
  scrollbars?: boolean;
}

export class Frame {
  protected frameWindow: Window | null = null;
  protected frameDocument: Document | null = null;
  protected watcherInterval: number | null = null;
  protected isDocumentInitialized = false;
  protected componentRef: ComponentRef<any> | null = null;
  protected isRebuilding = false;
  protected windowFeatures = {
    popup:		true,
    location:	false,
    toolbar:	false,
    menubar:	false,
    status:		false,
    resizable:	false,
    titlebar:	false,
    scrollbars:	false,
    showLoading: false
  };

  constructor(
    protected config: FrameConfig,
    protected appRef: ApplicationRef,
    protected injector: EnvironmentInjector
  ) {
    this.initialize();
  }

  getId() {
    return this.config.id;
  }

  setId(id: string) {
    this.config.id = id;
  }

  protected initialize(): void {
    const width = this.config.width || 400;
    const height = this.config.height || 100;

    console.log('[Frame] Initialize with config:', { width, height, id: this.config.id });

    const features: any = {
      ...this.windowFeatures,
      width: width,
      height: height,
    };

    if (this.config.left !== undefined && this.config.left !== null) {
      features.left = this.config.left;
    }

    if (this.config.top !== undefined && this.config.top !== null) {
      features.top = this.config.top;
    }

    const featuresString = Object.entries(features)
      .map(([ key, value ]) => key + '=' + (typeof(value) === 'boolean' ? (value ? 'yes' : 'no') : value))
      .join(',');

    console.log('[Frame] Features string:', featuresString);
    this.frameWindow = window.open('', this.config.id, featuresString);

    if(!this.frameWindow) {
      console.error('PopupFrame wurde blockiert oder konnte nicht geöffnet werden');
      // @ToDo notify client event for popup-blocker info
      return;
    }

    this.frameDocument = this.frameWindow.document;
    this.setupInitialDocument();
    // this.copyParentStyles();  // DEBUG: Deaktiviert
    this.startWatcher();
    this.setupCloseHandler();
  }

  protected setupInitialDocument(): void {
    if(!this.frameDocument) {
      return;
    }

    const parentTheme = document.documentElement.dataset['theme'] || '';
    const themeAttribute = parentTheme ? ` data-theme="${parentTheme}"` : '';

    this.frameDocument.open();
    this.frameDocument.write(`<!DOCTYPE html>
      <html lang="en"${themeAttribute}>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, shrink-to-fit=no" />
        <link rel="icon" href="./assets/icon.svg" type="image/svg" />
        <link rel="manifest" href="./manifest.json" />
        <link rel="mask-icon" href="./assets/icon.svg" color="#444444" />
        <link rel="icon" href="./assets/icon.ico" />
        <meta name="theme-color" content="#444444" />
        <title>${this.config.title || 'Frame'}</title>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          html, body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: #ffffff;
            width: 100%;
            height: 100%;
          }
        </style>
        <link rel="stylesheet" href="./Themes/Gradient.css" />
        <link rel="stylesheet" href="./Themes/Modern.css" />
        <link rel="stylesheet" href="./Themes/Comic.css" />
      </head>
      <body class="frame"></body>
      </html>`);
    this.frameDocument.close();

    this.isDocumentInitialized = true;
    this.copyParentStyles();
    this.setupThemeWatcher();
    registerCustomElements(this.frameWindow);
  }

  protected copyParentStyles(): void {
    if(!this.frameDocument) {
      return;
    }

    // Nur Styles kopieren, wenn das frameDocument ein separates Dokument ist
    if (this.frameDocument === document) {
      console.warn('[Frame] frameDocument ist das gleiche wie das Haupt-Dokument, kopiere keine Styles');
      return;
    }

    const parentStyles = document.querySelectorAll('style, link[rel="stylesheet"]');

    parentStyles.forEach(styleElement => {
      const clonedStyle = styleElement.cloneNode(true) as HTMLElement;
      this.frameDocument!.head.appendChild(clonedStyle);
    });

    console.log(`[Frame ${this.config.id}] copyParentStyles - copied ${parentStyles.length} initial styles`);

    // Beobachte neue Styles im Parent (z.B. Angular Component Styles mit ViewEncapsulation.None)
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if(!this.frameDocument) {
            return;
          }

          if(node instanceof HTMLStyleElement) {
            console.log(`[Frame ${this.config.id}] New <style> detected, content:`, node.textContent?.substring(0, 100));
            const cloned = node.cloneNode(true) as HTMLElement;
            this.frameDocument.head.appendChild(cloned);
          } else if(node instanceof HTMLLinkElement && node.rel === 'stylesheet') {
            console.log(`[Frame ${this.config.id}] New <link> detected:`, node.href);
            const cloned = node.cloneNode(true) as HTMLElement;
            this.frameDocument.head.appendChild(cloned);
          }
        });
      });
    });

    observer.observe(document.head, {
      childList: true
    });
  }

  protected setupThemeWatcher(): void {
    if(!this.frameDocument?.documentElement) {
      return;
    }

    const observer = new MutationObserver(() => {
      const parentTheme = document.documentElement.dataset['theme'];
      const frameHtml = this.frameDocument?.documentElement;

      if(frameHtml && parentTheme !== frameHtml.dataset['theme']) {
        console.log(`[Frame ${this.config.id}] Theme changed from "${frameHtml.dataset['theme']}" to "${parentTheme}"`);
        frameHtml.dataset['theme'] = parentTheme || '';
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  protected startWatcher(): void {
    this.watcherInterval = window.setInterval(() => {
      this.checkAndRenderDocument();
    }, 10) as any;

    console.log(`[Frame ${this.config.id}] Document-Watcher gestartet (500ms Interval)`);
  }

  protected checkAndRenderDocument(): void {
    if(this.isRebuilding) {
      return;
    }

    if(!this.frameWindow || this.frameWindow.closed) {
      this.handleWindowClosed();
      return;
    }

    try {
      const currentDoc = this.frameWindow.document;
      const isNewDocument = (currentDoc !== this.frameDocument || !currentDoc.querySelector('body'));

      if(isNewDocument) {
        console.log(`[Frame ${this.config.id}] Document-Reset erkannt - Re-initialisiere...`);
        this.isRebuilding = true;

        if(this.componentRef) {
          try {
            this.appRef.detachView(this.componentRef.hostView);
            this.componentRef.destroy();
          } catch (e) {
            console.warn('Cleanup-Fehler (wird ignoriert):', e);
          }

          this.componentRef = null;
        }

        this.frameDocument = currentDoc;

        if (currentDoc.readyState === 'loading') {
          currentDoc.addEventListener('DOMContentLoaded', () => {
            this.setupInitialDocument();
            this.renderContent();
            this.isRebuilding = false;
          }, {
            once: true
          });
        } else {
          this.setupInitialDocument();
          // this.copyParentStyles();  // DEBUG: Deaktiviert
          this.renderContent();
          this.isRebuilding = false;
        }

        this.isDocumentInitialized = true;
      } else {
        const appRoot = currentDoc.querySelector('body');

        if(!appRoot || !currentDoc.body.contains(appRoot)) {
          console.log(`[Frame ${this.config.id}] Body fehlt - Re-initialisiere...`);

          this.isRebuilding = true;
          this.setupInitialDocument();
          this.renderContent();
          this.isRebuilding = false;
        }
      }

    } catch (error) {
      console.warn(`[Frame ${this.config.id}] Document-Zugriff fehlgeschlagen:`, error);
      this.isRebuilding = false;
      this.handleWindowClosed();
    }
  }

  protected renderContent(): void {}

  protected renderComponent<T>(component: Type<T>, inputs?: Partial<T>): ComponentRef<T> | null {
    if (!this.frameDocument) {
      return null;
    }

    const appRoot = this.frameDocument.querySelector('body');

    if(!appRoot) {
      return null;
    }

    if(this.componentRef) {
      this.componentRef.destroy();
    }

    this.componentRef = createComponent(component, {
      environmentInjector: this.injector,
      hostElement: appRoot
    });

    if(inputs) {
      Object.assign(this.componentRef.instance, inputs);
      this.componentRef.changeDetectorRef.detectChanges();
    }

    this.appRef.attachView(this.componentRef.hostView);

    return this.componentRef as ComponentRef<T>;
  }

  protected setupCloseHandler(): void {
    if(!this.frameWindow) {
      return;
    }

    this.frameWindow.addEventListener('beforeunload', (event) => {
      console.log(`[Frame ${this.config.id}] beforeunload Event - User drückt F5 oder schließt Fenster`);
    });

    this.frameWindow.addEventListener('unload', () => {
      console.log(`[Frame ${this.config.id}] unload Event - Fenster wird geschlossen`);
    });

    this.frameWindow.addEventListener('pagehide', (event) => {
      if((event as PageTransitionEvent).persisted) {
        console.log(`[Frame ${this.config.id}] Page goes to back/forward cache`);
      } else {
        console.log(`[Frame ${this.config.id}] Page wird entladen`);
      }
    });
  }

  protected handleWindowClosed(): void {
    this.cleanup();
  }

  protected cleanup(): void {
    if(this.watcherInterval !== null) {
      clearInterval(this.watcherInterval);
      this.watcherInterval = null;
    }

    if(this.componentRef) {
      this.appRef.detachView(this.componentRef.hostView);
      this.componentRef.destroy();
      this.componentRef = null;
    }
  }

  public close(): void {
    this.cleanup();

    if(this.frameWindow && !this.frameWindow.closed) {
      this.frameWindow.close();
    }

    this.frameWindow = null;
    this.frameDocument = null;
  }

  public isOpen(): boolean {
    return this.frameWindow !== null && !this.frameWindow.closed;
  }

  public focus(): void {
    if(this.frameWindow && !this.frameWindow.closed) {
      this.frameWindow.focus();
    }
  }

  public getWindow(): Window | null {
    return this.frameWindow;
  }

  public getDocument(): Document | null {
    return this.frameDocument;
  }

  public getDebugInfo(): {
    id: string;
    isOpen: boolean;
    isRebuilding: boolean;
    documentExists: boolean;
    appRootExists: boolean;
    documentUrl: string;
    watcherActive: boolean;
  } {
    return {
      id: this.config.id,
      isOpen: this.isOpen(),
      isRebuilding: this.isRebuilding,
      documentExists: !!this.frameDocument,
      appRootExists: !!this.frameDocument?.querySelector('body'),
      documentUrl: this.frameDocument?.location.href || 'N/A',
      watcherActive: this.watcherInterval !== null
    };
  }
}

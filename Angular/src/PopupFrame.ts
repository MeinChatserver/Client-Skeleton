import { ApplicationRef, ComponentRef, createComponent, EnvironmentInjector } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Frame, FrameConfig } from './Frame';
import { Button } from './Components';
import { PopupRenderer } from './PopupRenderer';
import { PopupBackground, PopupButton } from './Models/Network/Popup';

export interface PopupConfig extends FrameConfig {
  content?: any;
  showCloseButton?: boolean;
  background?: PopupBackground;
  buttons?: PopupButton[];
  /** Schriftfarbe des Fensterrumpfs. */
  textColor?: string;
}

export class PopupFrame extends Frame {
  protected content: any;
  protected eventListeners: Map<string, Function[]> = new Map();
  protected okButtonRef: ComponentRef<Button> | null = null;
  /** Die eingestellten Knoepfe der Fussleiste - beim Aufraeumen zu zerstoeren. */
  protected buttonRefs: ComponentRef<Button>[] = [];
  protected popupRenderer: PopupRenderer | null = null;

  constructor(
    config: PopupConfig,
    appRef: ApplicationRef,
    injector: EnvironmentInjector
  ) {
    console.log('[PopupFrame] constructor input:', config);
    const frameConfig = {
      ...config,
      width: config.width || 400,
      height: config.height || 100
    };
    console.log('[PopupFrame] frameConfig to pass:', frameConfig);
    super(frameConfig, appRef, injector);

    // Content ist entweder config.content oder config selbst
    this.content = config.content || config;
    console.log('[PopupFrame] Set content:', this.content);
    this.renderContent();
  }

  protected override renderContent(): void {
    if (!this.frameDocument) {
      return;
    }

    const appRoot = this.frameDocument.querySelector('body');

    if(!appRoot) {
      return;
    }

    // Content kann entweder ein Array sein oder ein Objekt mit elements property
    const elements = Array.isArray(this.content) ? this.content : this.content.elements;

    if (elements && Array.isArray(elements)) {
      this.renderWithComponents(appRoot, elements);
    } else {
      console.error('[PopupFrame] No elements found in content');
    }
  }

  private renderWithComponents(appRoot: Element, elements: any[]): void {
    console.log('[PopupFrame] renderWithComponents called with', elements.length, 'elements');
    const wrapper = this.frameDocument!.createElement('div');
    wrapper.className = 'mcs-popup-wrapper';

    const body = this.frameDocument!.createElement('div');
    body.className = 'mcs-popup-body';
    this.applyBackground(body);
    wrapper.appendChild(body);

    const footer = this.frameDocument!.createElement('div');
    footer.className = 'mcs-popup-footer';
    footer.id = 'ok-btn-container';
    wrapper.appendChild(footer);

    appRoot.appendChild(wrapper);

    this.addPopupStyles(appRoot);

    const sanitizer = this.injector.get(DomSanitizer);
    this.popupRenderer = new PopupRenderer(this.appRef, this.injector, this.frameDocument, sanitizer);
    this.popupRenderer.renderElements(elements, body);

    this.renderButtons();
  }

  /**
   * Setzt das Hintergrundbild des Fensterrumpfs.
   *
   * Dasselbe Vokabular wie im Chatraum: Das Bild steht in der CSS-Variablen
   * --room-background-image, die Anordnung im Attribut data-position. Die Regeln
   * dazu stehen in addPopupStyles() und stammen aus Client/CSS/Background.css.
   */
  private applyBackground(body: HTMLElement): void {
    const config = this.config as PopupConfig;

    if(config.textColor) {
      body.style.setProperty('--window-text-color', config.textColor);
    }

    const background = config.background;

    if(!background || !background.image) {
      return;
    }

    body.style.setProperty('--room-background-image', `url("${background.image.replace(/"/g, '\\"')}")`);
    body.setAttribute('data-position', background.position || 'STRETCHED');
  }

  private addPopupStyles(container: Element): void {
    const style = this.frameDocument!.createElement('style');
    style.textContent = `
      * {
        box-sizing: border-box !important;
      }

      body {
        margin: 0 !important;
        padding: 0 !important;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      }

      .mcs-popup-wrapper {
        display: flex !important;
        flex-direction: column !important;
        height: 100vh !important;
        margin: 0 !important;
        padding: 0 !important;
      }

      .mcs-popup-body {
        flex: 1 !important;
        padding: 20px !important;
        overflow-y: auto !important;
        background: white !important;
        /* Schriftfarbe des Fensters; ohne Angabe die Vorgabe. */
        color: var(--window-text-color, #222) !important;
      }

      /*
        Hintergrundbild des Fensterrumpfs. Die Anordnungen entsprechen denen des
        Chatraums (Client/CSS/Background.css) - dieselben Namen, damit im
        Fenster-Designer dieselbe Auswahl steht.
      */
      .mcs-popup-body[data-position] {
        background-image: var(--room-background-image) !important;
        background-repeat: no-repeat !important;
        background-position: center center !important;
        background-size: cover !important;
      }

      .mcs-popup-body[data-position='STRETCHED'] { background-size: 100% 100% !important; }
      .mcs-popup-body[data-position='SCALED_FILL_CENTER_1'] { background-size: cover !important; }
      .mcs-popup-body[data-position='SCALED_FILL_CENTER_2'] { background-size: contain !important; }
      .mcs-popup-body[data-position='SCALED_FILL_CENTER_3'] { background-size: auto !important; }
      .mcs-popup-body[data-position='SCALED_HEIGHT_RIGHT'] { background-position: center right !important; background-size: auto 100px !important; }
      .mcs-popup-body[data-position='SCALED_WIDTH_TOP'] { background-position: top center !important; background-size: 100px auto !important; }
      .mcs-popup-body[data-position='SCALED_WIDTH_BOTTOM'] { background-position: bottom center !important; background-size: 100px auto !important; }
      .mcs-popup-body[data-position='TILED'] { background-repeat: repeat !important; background-size: auto !important; }
      .mcs-popup-body[data-position='TILED_ZOOM_2'] { background-repeat: repeat !important; background-size: 200% !important; }
      .mcs-popup-body[data-position='TILED_ZOOM_3'] { background-repeat: repeat !important; background-size: 300% !important; }
      .mcs-popup-body[data-position='TILED_ROWS_OFFSET'] { background-image: var(--room-background-image), var(--room-background-image) !important; background-repeat: repeat-x !important; background-position: 0 0, 50% 50% !important; background-size: auto !important; }
      .mcs-popup-body[data-position='TILED_ROWS_ZOOM_2'] { background-image: var(--room-background-image), var(--room-background-image) !important; background-repeat: repeat-x !important; background-position: 0 0, 50% 50% !important; background-size: 200% !important; }
      .mcs-popup-body[data-position='TILED_ROWS_ZOOM_3'] { background-image: var(--room-background-image), var(--room-background-image) !important; background-repeat: repeat-x !important; background-position: 0 0, 50% 50% !important; background-size: 300% !important; }
      .mcs-popup-body[data-position='TILED_COLUMS'] { background-repeat: repeat-y !important; background-size: auto !important; }
      .mcs-popup-body[data-position='TILED_COLUMS_ZOOM_2'] { background-repeat: repeat-y !important; background-size: 200% !important; }
      .mcs-popup-body[data-position='TILED_COLUMS_ZOOM_3'] { background-repeat: repeat-y !important; background-size: 300% !important; }
      .mcs-popup-body[data-position='CENTERED'] { background-position: 50% 50% !important; background-size: auto !important; }
      .mcs-popup-body[data-position='CENTERED_2'] { background-position: 50% 50% !important; background-size: 200% !important; }
      .mcs-popup-body[data-position='CENTERED_3'] { background-position: 50% 50% !important; background-size: 300% !important; }

      .mcs-popup-footer {
        flex: 0 !important;
        display: flex !important;
        justify-content: center !important;
        align-items: center !important;
        padding: 12px 20px !important;
        border-top: 1px solid #e0e0e0 !important;
        background: #f5f5f5 !important;
        margin: 0 !important;
        gap: 10px !important;
      }

      ui-button {
        min-width: auto !important;
      }

      ui-button button {
        padding: 8px 24px !important;
        min-width: 80px !important;
        height: auto !important;
      }

      .popup-element-wrapper {
        margin-bottom: 15px !important;
        display: flex !important;
        flex-direction: column !important;
      }

      .popup-input-label,
      .popup-select-label,
      .popup-calendar-label {
        display: block !important;
        font-weight: 600 !important;
        font-size: 14px !important;
        color: #222 !important;
        margin-bottom: 6px !important;
      }

      .popup-input-wrapper,
      .popup-select-wrapper,
      .popup-calendar-wrapper {
        width: 100% !important;
      }

      .popup-split-container {
        display: grid !important;
        width: 100% !important;
        margin-bottom: 15px !important;
      }

      .popup-split-item {
        display: flex !important;
        flex-direction: column !important;
        gap: 10px !important;
      }

      .popup-content-wrapper {
        padding: 10px 0 !important;
        color: #333 !important;
        line-height: 1.5 !important;
        font-size: 14px !important;
      }

      .popup-content-wrapper p {
        margin: 0 0 10px 0 !important;
      }

      .popup-content-wrapper p:last-child {
        margin-bottom: 0 !important;
      }

      .popup-content-wrapper h1,
      .popup-content-wrapper h2,
      .popup-content-wrapper h3,
      .popup-content-wrapper h4,
      .popup-content-wrapper h5,
      .popup-content-wrapper h6 {
        margin: 10px 0 !important;
      }

      .popup-content-wrapper ul,
      .popup-content-wrapper ol {
        margin: 10px 0 !important;
        padding-left: 20px !important;
      }

      .popup-textarea-label {
        display: block !important;
        font-weight: 600 !important;
        font-size: 14px !important;
        color: #222 !important;
        margin-bottom: 6px !important;
      }

      .popup-textarea-wrapper {
        width: 100% !important;
        margin-bottom: 15px !important;
      }

      .popup-textarea-wrapper textarea {
        width: 100% !important;
        padding: 8px 12px !important;
        border: 1px solid #ccc !important;
        border-radius: 4px !important;
        font-family: monospace !important;
        font-size: 12px !important;
        resize: vertical !important;
      }

      .popup-checkbox-wrapper,
      .popup-radio-item {
        display: flex !important;
        align-items: center !important;
        margin-bottom: 8px !important;
      }

      .popup-checkbox-wrapper input[type="checkbox"],
      .popup-radio-item input[type="radio"] {
        margin-right: 8px !important;
        cursor: pointer !important;
      }

      .popup-checkbox-label,
      .popup-radio-item label {
        cursor: pointer !important;
        user-select: none !important;
      }

      .popup-radio-group-label {
        display: block !important;
        font-weight: 600 !important;
        font-size: 14px !important;
        color: #222 !important;
        margin-bottom: 10px !important;
      }

      .popup-radio-options {
        display: flex !important;
        flex-direction: column !important;
        gap: 8px !important;
      }

      .popup-slider-label {
        display: block !important;
        font-weight: 600 !important;
        font-size: 14px !important;
        color: #222 !important;
        margin-bottom: 6px !important;
      }

      .popup-slider-wrapper {
        display: flex !important;
        align-items: center !important;
        gap: 10px !important;
        margin-bottom: 15px !important;
      }

      .popup-slider-input {
        flex: 1 !important;
        cursor: pointer !important;
      }

      .popup-slider-value {
        min-width: 50px !important;
        text-align: right !important;
        font-weight: 500 !important;
      }

      .popup-tabs-wrapper {
        margin-bottom: 15px !important;
        border: 1px solid #ddd !important;
        border-radius: 4px !important;
        overflow: hidden !important;
      }

      .popup-tabs-list {
        display: flex !important;
        border-bottom: 2px solid #ddd !important;
        background: #f9f9f9 !important;
      }

      .popup-tab-button {
        flex: 1 !important;
        padding: 12px !important;
        border: none !important;
        background: transparent !important;
        cursor: pointer !important;
        font-size: 14px !important;
        font-weight: 500 !important;
        color: #666 !important;
        border-bottom: 3px solid transparent !important;
        transition: all 0.2s !important;
      }

      .popup-tab-button:hover {
        color: #333 !important;
      }

      .popup-tab-button.active {
        color: #0066cc !important;
        border-bottom-color: #0066cc !important;
      }

      .popup-tabs-content {
        position: relative !important;
      }

      .popup-tab-panel {
        display: none !important;
        padding: 15px !important;
      }

      .popup-tab-panel.active {
        display: block !important;
      }

      /*
        Die drei Style-Varianten des Tabs-Elements aus dem Fenster-Designer.
        Die Grundform oben ist die Variante "tabs".
      */
      .popup-tabs-tabs .popup-tab-button {
        margin-bottom: -2px !important;
        border: 1px solid transparent !important;
        border-radius: 4px 4px 0 0 !important;
      }

      .popup-tabs-tabs .popup-tab-button.active {
        background: #fff !important;
        border-color: #ddd !important;
        border-bottom-color: #fff !important;
      }

      .popup-tabs-underline {
        border: none !important;
        border-radius: 0 !important;
      }

      .popup-tabs-underline .popup-tabs-list {
        background: transparent !important;
      }

      .popup-tabs-underline .popup-tab-panel {
        padding: 15px 0 !important;
      }

      .popup-tabs-pills {
        border: none !important;
        border-radius: 0 !important;
        overflow: visible !important;
      }

      .popup-tabs-pills .popup-tabs-list {
        gap: 8px !important;
        border-bottom: none !important;
        background: transparent !important;
        flex-wrap: wrap !important;
      }

      .popup-tabs-pills .popup-tab-button {
        flex: 0 0 auto !important;
        padding: 8px 16px !important;
        border-radius: 999px !important;
        border-bottom: none !important;
        background: #eef1f5 !important;
      }

      .popup-tabs-pills .popup-tab-button.active {
        background: #0066cc !important;
        color: #fff !important;
      }

      .popup-tabs-pills .popup-tab-panel {
        padding: 15px 0 !important;
      }

      .popup-grid-wrapper {
        display: grid !important;
        margin-bottom: 15px !important;
      }

      .popup-grid-item {
        display: flex !important;
        flex-direction: column !important;
      }

      .popup-checkbox-options {
        display: flex !important;
        flex-direction: column !important;
        gap: 8px !important;
        margin-bottom: 15px !important;
      }

      .popup-checkbox-item {
        display: flex !important;
        align-items: center !important;
      }

      .popup-checkbox-item input[type="checkbox"] {
        margin-right: 8px !important;
        cursor: pointer !important;
      }

      .popup-checkbox-item label {
        cursor: pointer !important;
        user-select: none !important;
      }

      .popup-link-wrapper {
        margin-bottom: 15px !important;
      }

      .popup-link {
        color: #0066cc !important;
        text-decoration: none !important;
        cursor: pointer !important;
        font-weight: 500 !important;
      }

      .popup-link:hover {
        text-decoration: underline !important;
      }

      .popup-clock-label {
        display: block !important;
        font-weight: 600 !important;
        font-size: 14px !important;
        color: #222 !important;
        margin-bottom: 6px !important;
      }

      .popup-clock-wrapper {
        width: 100% !important;
        margin-bottom: 15px !important;
      }

      .popup-clock-wrapper input[type="time"] {
        width: 100% !important;
        padding: 8px 12px !important;
        border: 1px solid #ccc !important;
        border-radius: 4px !important;
        font-size: 14px !important;
      }

      .popup-button-wrapper {
        margin-bottom: 15px !important;
      }

      .popup-button-wrapper ui-button {
        width: 100% !important;
      }

      .popup-button-wrapper ui-button button {
        width: 100% !important;
        padding: 10px 20px !important;
        height: auto !important;
      }
    `;
    this.frameDocument!.head.appendChild(style);
  }

  protected buildContentFromJSON(content: any): string {
    if(typeof content === 'string') {
      return `<div class="popup-content">${content}</div>`;
    }

    if(Array.isArray(content)) {
      return this.buildFromElements(content);
    }

    if(content.type === 'form') {
      return this.buildForm(content);
    }

    if(content.type === 'message') {
      return this.buildMessage(content);
    }

    if(content.type === 'custom' && content.html) {
      return content.html;
    }

    return '<div>Kein Content definiert</div>';
  }

  protected buildFromElements(elements: any[]): string {
    const sorted = [...elements].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const html = sorted.map(el => this.buildElement(el)).join('');

    return `
      <div class="mcs-popup-wrapper">
        <div class="mcs-popup-body">
          ${html}
        </div>
        <div class="mcs-popup-footer">
          <div id="ok-btn" class="mcs-popup-footer-btn"></div>
        </div>
      </div>
      <style>
        .mcs-popup-wrapper {
          display: flex !important;
          flex-direction: column !important;
          height: 100vh !important;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        .mcs-popup-body {
          flex: 1 !important;
          padding: 20px !important;
          overflow-y: auto !important;
        }
        .mcs-popup-label {
          display: block !important;
          font-weight: 600 !important;
          font-size: 15px !important;
          color: #222 !important;
          margin-bottom: 10px !important;
        }
        .mcs-popup-content {
          color: #555 !important;
          line-height: 1.5 !important;
          font-size: 14px !important;
        }
        .mcs-popup-footer {
          display: flex !important;
          justify-content: flex-end !important;
          padding: 10px 20px !important;
          border-top: 1px solid #e0e0e0 !important;
          background: #f9f9f9 !important;
          margin: 0 !important;
        }
        .mcs-popup-footer-btn {
          min-width: 80px !important;
          height: 34px !important;
        }
      </style>
    `;
  }

  protected buildElement(element: any): string {
    switch(element.type) {
      case 'label':
        return `<label class="mcs-popup-label">${element.label ?? ''}</label>`;
      case 'content':
        return `<div class="mcs-popup-content">${element.content ?? ''}</div>`;
      case 'split':
        return this.buildSplit(element);
      default:
        return '';
    }
  }

  protected buildSplit(split: any): string {
    const direction = split.direction || 'horizontal';
    const ratios: number[] = split.ratios || Array(split.splits).fill(100 / split.splits);
    const gap = split.gap || 10;

    const gridTemplateValue = direction === 'horizontal'
      ? `grid-template-columns: ${ratios.map((r: number) => `${r}fr`).join(' ')}`
      : `grid-template-rows: ${ratios.map((r: number) => `${r}fr`).join(' ')}`;

    const childrenHTML = (split.children || [])
      .map((childGroup: any[], index: number) => {
        const groupHTML = childGroup
          .map(child => this.buildElement(child))
          .join('');
        return `<div class="mcs-split-item">${groupHTML}</div>`;
      })
      .join('');

    return `
      <div class="mcs-split-container" style="${gridTemplateValue}; gap: ${gap}px;">
        ${childrenHTML}
      </div>
      <style>
        .mcs-split-container {
          display: grid !important;
          width: 100% !important;
        }
        .mcs-split-item {
          display: flex !important;
          flex-direction: column !important;
          gap: 10px !important;
        }
      </style>
    `;
  }

  /**
   * Baut die Fussleiste aus den eingestellten Knoepfen.
   *
   * Ohne eigene Knoepfe bleibt es beim bisherigen einzelnen OK - das aber jetzt
   * auch schliesst: Vorher trug es keinen Klick-Handler und war damit reine
   * Zierde.
   */
  protected renderButtons(): void {
    const buttons = (this.config as PopupConfig).buttons ?? [];

    if(buttons.length === 0) {
      this.renderOkButton();
      return;
    }

    const container = this.frameDocument?.getElementById('ok-btn-container');

    if(!container) {
      return;
    }

    for(const button of buttons) {
      const host = this.frameDocument!.createElement('div');
      container.appendChild(host);

      const ref = createComponent(Button, {
        environmentInjector: this.injector,
        hostElement: host
      });

      ref.instance.text = button.label;
      ref.changeDetectorRef.detectChanges();
      this.appRef.attachView(ref.hostView);

      host.addEventListener('click', () => this.runButtonAction(button));
      this.buttonRefs.push(ref);
    }
  }

  /**
   * Fuehrt aus, was am Knopf eingestellt ist.
   *
   * `command` nimmt denselben Weg wie das Link-Element: ein ui-command-Ereignis,
   * das die Anwendung aufgreift und als Chatbefehl schickt. `submit` sammelt die
   * Werte der Felder ein und meldet sie als ui-submit; wer nichts damit anfaengt,
   * bekommt wenigstens ein geschlossenes Fenster.
   */
  protected runButtonAction(button: PopupButton): void {
    const target = (button.target ?? '').trim();

    switch(button.action) {
      case 'command':
        if(target.length > 0) {
          this.dispatch('ui-command', target);
        }

        this.close();
      break;

      case 'url':
        if(target.length > 0) {
          this.frameWindow?.open(target, '_blank', 'noopener');
        }
      break;

      case 'submit':
        this.dispatch('ui-submit', {
          name:   this.config.id,
          values: Object.fromEntries(this.popupRenderer?.getValues() ?? new Map())
        });

        this.close();
      break;

      default:
        this.close();
      break;
    }
  }

  private dispatch(name: string, detail: unknown): void {
    const body = this.frameDocument?.querySelector('.mcs-popup-wrapper');

    body?.dispatchEvent(new CustomEvent(name, {
      detail:   detail,
      bubbles:  true,
      composed: true
    }));

    // Zusaetzlich am oeffnenden Fenster: Das Popup ist ein eigenes Dokument,
    // ein Ereignis darin erreicht die Anwendung sonst nicht.
    window.dispatchEvent(new CustomEvent(name, { detail: detail }));
  }

  protected renderOkButton(): void {
    if (!this.frameDocument) {
      return;
    }

    let slot = this.frameDocument.getElementById('ok-btn');
    let container = this.frameDocument.getElementById('ok-btn-container');

    // If no slot exists, create one (for old-style popups)
    if (!slot && !container) {
      const footer = this.frameDocument.querySelector('.mcs-popup-footer');
      if (footer) {
        slot = this.frameDocument.createElement('div');
        slot.id = 'ok-btn';
        footer.appendChild(slot);
      } else {
        return;
      }
    }

    const hostElement = slot || container;
    if (!hostElement) {
      return;
    }

    if (this.okButtonRef) {
      this.appRef.detachView(this.okButtonRef.hostView);
      this.okButtonRef.destroy();
    }

    this.okButtonRef = createComponent(Button, {
      environmentInjector: this.injector,
      hostElement: hostElement as HTMLElement
    });
    this.okButtonRef.instance.text = 'OK';
    this.okButtonRef.changeDetectorRef.detectChanges();
    this.appRef.attachView(this.okButtonRef.hostView);

    // Ohne Handler war das OK reine Zierde - das Fenster liess sich nur ueber
    // das Fensterkreuz schliessen.
    (hostElement as HTMLElement).addEventListener('click', () => this.close());
  }

  protected override cleanup(): void {
    if (this.popupRenderer) {
      this.popupRenderer.cleanup();
      this.popupRenderer = null;
    }

    if (this.okButtonRef) {
      this.appRef.detachView(this.okButtonRef.hostView);
      this.okButtonRef.destroy();
      this.okButtonRef = null;
    }

    for (const ref of this.buttonRefs) {
      this.appRef.detachView(ref.hostView);
      ref.destroy();
    }

    this.buttonRefs = [];
    super.cleanup();
  }

  protected buildForm(config: any): string {
    const fields = config.fields || [];
    const fieldsHTML = fields.map((field: any) => {
      return `
        <div class="mcs-form-group">
          <label for="${field.id}">${field.label || field.id}</label>
          <input
            type="${field.type || 'text'}"
            id="${field.id}"
            name="${field.id}"
            placeholder="${field.placeholder || ''}"
            ${field.required ? 'required' : ''}
          />
        </div>
      `;
    }).join('');

    return `
      <div class="mcs-popup-container">
        <h2>${config.title || 'Formular'}</h2>
        <form id="popup-form">
          ${fieldsHTML}
          <div class="mcs-form-actions">
            <button type="submit" class="mcs-btn-primary">
              ${config.submitLabel || 'Absenden'}
            </button>
            <button type="button" class="mcs-btn-secondary" id="cancel-btn">
              ${config.cancelLabel || 'Abbrechen'}
            </button>
          </div>
        </form>
      </div>
      <style>
        .mcs-popup-container {
          padding: 20px !important;
        }
        .mcs-popup-container h2 {
          margin-bottom: 20px !important;
          color: #333 !important;
        }
        .mcs-form-group {
          margin-bottom: 15px !important;
        }
        .mcs-form-group label {
          display: block !important;
          margin-bottom: 5px !important;
          font-weight: 500 !important;
          color: #555 !important;
        }
        .mcs-form-group input {
          width: 100% !important;
          padding: 8px 12px !important;
          border: 1px solid #ddd !important;
          border-radius: 4px !important;
          font-size: 14px !important;
        }
        .mcs-form-group input:focus {
          outline: none !important;
          border-color: #0066cc !important;
        }
        .mcs-form-actions {
          display: flex !important;
          gap: 10px !important;
          margin-top: 20px !important;
        }
        .mcs-btn-primary, .mcs-btn-secondary {
          padding: 10px 20px !important;
          border: none !important;
          border-radius: 4px !important;
          cursor: pointer !important;
          font-size: 14px !important;
          font-weight: 500 !important;
        }
        .mcs-btn-primary {
          background: #0066cc !important;
          color: white !important;
        }
        .mcs-btn-primary:hover {
          background: #0052a3 !important;
        }
        .mcs-btn-secondary {
          background: #e0e0e0 !important;
          color: #333 !important;
        }
        .mcs-btn-secondary:hover {
          background: #d0d0d0 !important;
        }
      </style>
    `;
  }

  protected buildMessage(config: any): string {
    return `
      <div class="mcs-popup-container mcs-message-container">
        ${config.icon ? `<div class="mcs-message-icon">${config.icon}</div>` : ''}
        <h2>${config.title || 'Nachricht'}</h2>
        <p>${config.message || ''}</p>
        <div class="mcs-form-actions">
          <button type="button" class="mcs-btn-primary" id="ok-btn">
            ${config.okLabel || 'OK'}
          </button>
        </div>
      </div>
      <style>
        .mcs-message-container {
          text-align: center !important;
          padding: 30px !important;
        }
        .mcs-message-icon {
          font-size: 48px !important;
          margin-bottom: 20px !important;
        }
        .mcs-message-container h2 {
          margin-bottom: 15px !important;
          color: #333 !important;
        }
        .mcs-message-container p {
          color: #666 !important;
          margin-bottom: 25px !important;
          line-height: 1.5 !important;
        }
      </style>
    `;
  }

  protected setupEventListeners(): void {
    if (!this.frameDocument) {
      return;
    }

    const form = this.frameDocument.getElementById('popup-form');
    const okBtn = this.frameDocument.getElementById('ok-btn');
    const cancelBtn = this.frameDocument.getElementById('cancel-btn');
    const inputs = this.frameDocument.querySelectorAll('input');

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit(e as Event);
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        this.emit('cancel');
        this.close();
      });
    }

    if (okBtn) {
      okBtn.addEventListener('click', () => {
        this.emit('ok');
        this.close();
      });
    }

    inputs.forEach(input => {
      input.addEventListener('input', (e) => {
        this.handleInputChange(e as Event);
      });
    });
  }

  protected handleFormSubmit(event: Event): void {
    const form = event.target as HTMLFormElement;
    const formData = new FormData(form);
    const data: any = {};

    formData.forEach((value, key) => {
      data[key] = value;
    });

    this.emit('submit', data);
  }

  protected handleInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.emit('input-change', {
      id: input.id,
      value: input.value
    });
  }

  public on(eventName: string, callback: Function): void {
    if (!this.eventListeners.has(eventName)) {
      this.eventListeners.set(eventName, []);
    }

    this.eventListeners.get(eventName)!.push(callback);
  }

  public off(eventName: string, callback?: Function): void {
    if (!callback) {
      this.eventListeners.delete(eventName);
      return;
    }

    const listeners = this.eventListeners.get(eventName);

    if (listeners) {
      const index = listeners.indexOf(callback);

      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  protected emit(eventName: string, data?: any): void {
    const listeners = this.eventListeners.get(eventName);

    if (listeners) {
      listeners.forEach(callback => callback(data));
    }
  }

  public updateContent(newContent: any): void {
    this.content = newContent;
    this.renderContent();
  }

  public setInputValue(inputId: string, value: string): void {
    if(!this.frameDocument) {
      return;
    }

    const input = this.frameDocument.getElementById(inputId) as HTMLInputElement;

    if (input) {
      input.value = value;
    }
  }

  public getInputValue(inputId: string): string | null {
    if (!this.frameDocument) {
      return null;
    }

    const input = this.frameDocument.getElementById(inputId) as HTMLInputElement;

    return input ? input.value : null;
  }
}

import {Packet} from './Packet';
import {Component} from '@angular/core';
import {Size} from '../Size';

/**
 * Dieses Paket kann ein PopupFrame am Clienten anzeigen.
 *
 * @docs https://github.com/MeinChatserver/Documentation/blob/main/Protocol/Packets/POPUP.md
 **/
/** Hintergrundbild des Fensterrumpfs - Datei plus Anordnung, wie beim Chatraum. */
export interface PopupBackground {
  image: string;
  position: string;
}

/**
 * Ein Knopf der Fussleiste.
 *
 * `action` sagt, was er tut: `close` schliesst, `submit` meldet die Werte der
 * Felder, `command` schickt einen Chatbefehl, `url` oeffnet eine Adresse.
 * `target` traegt Befehl bzw. Adresse.
 */
export interface PopupButton {
  label: string;
  action: 'submit' | 'close' | 'command' | 'url';
  target?: string;
  style: 'primary' | 'secondary' | 'success' | 'danger';
}

export class Popup extends Packet {
  private name: string | null = null;
  private title: string | null = null;
  private size: Size | null = null;
  private textColor: string | null = null;
  private background: PopupBackground | null = null;
  private buttons: PopupButton[] = [];
  private elements: Component[] = [];

  constructor(data: any) {
    super('POPUP', data);

    let width: number | null = null;
    let height: number | null = null;

    if(data.size) {
      width = data.size.width ?? null;
      height = data.size.height ?? null;
    } else {
      width = data.width ?? null;
      height = data.height ?? null;
    }

    if(width !== null || height !== null) {
      this.size = new Size(width, height);
    }

    if(data.name) {
      this.name = data.name;
    }

    if(data.title) {
      this.title = data.title;
    }

    if(data.textColor) {
      this.textColor = data.textColor;
    }

    if(data.background && data.background.image) {
      this.background = {
        image:    data.background.image,
        position: data.background.position ?? 'STRETCHED'
      };
    }

    if(Array.isArray(data.buttons)) {
      this.buttons = data.buttons.filter((button: PopupButton) => button && button.label);
    }

    if(data.elements) {
      this.elements = data.elements;
    }
  }

  hasTextColor() {
    return this.textColor !== null;
  }

  getTextColor(): string | null {
    return this.textColor;
  }

  hasBackground() {
    return this.background !== null;
  }

  getBackground(): PopupBackground | null {
    return this.background;
  }

  hasButtons() {
    return this.buttons.length > 0;
  }

  getButtons(): PopupButton[] {
    return this.buttons;
  }

  hasName() {
    return this.name !== null;
  }

  getName(): string | null {
    return this.name;
  }

  hasSize() {
    return this.size !== null;
  }

  getSize(): Size | null {
    return this.size;
  }

  hasTitle() {
    return this.title !== null;
  }

  getTitle(): string | null {
    return this.title;
  }

  hasElements() {
    return this.elements.length > 0;
  }

  getElements(): Component[] {
    return this.elements;
  }
}

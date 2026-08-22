/**
 * Mein Chatserver
 * ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 * Licensed Materials - Property of mein-chatserver.de.
 * © Copyright 2024. All Rights Reserved.
 *
 * @version 2.0.0
 * @author  Adrian Preuß
 */
import { Injectable, ApplicationRef, EnvironmentInjector } from '@angular/core';
import { Frame } from './Frame';
import { PopupFrame, PopupConfig } from './PopupFrame';
import { ChatroomFrame } from './ChatroomFrame';
import { PrivateFrame } from './PrivateFrame';
import { Client } from './Client';
import {Popup, WindowRoom } from './Models/Network';

@Injectable({
  providedIn: 'root'
})
export class WindowManager {
  private frames: Map<string, Frame> = new Map();

  constructor(
    private appRef: ApplicationRef,
    private injector: EnvironmentInjector
  ) {}

  /*
  * Erstellt ein neues Popup-Fenster und registriert dies zeitgleich im WindowManager.
  *
  * @praram popup Popup
  * @return PopupFrame
  */
  createPopup(popup: Popup): PopupFrame {
    let config: PopupConfig = {
      id: popup.getName() ?? 'popup-' + Math.random().toString(36).substr(2, 9)
    };

    if(popup.hasTitle()) {
      config.title = popup.getTitle() ?? 'Neues Fenster';
    }

    if(popup.hasSize()) {
      const size = popup.getSize();

      if(size?.hasWidth()) {
        config.width = size?.getWidth() ?? 400;
      }

      if(size?.hasHeight()) {
        config.height = size?.getHeight() ?? 100;
      }
    }

    if(popup.hasTextColor()) {
      config.textColor = popup.getTextColor() ?? undefined;
    }

    if(popup.hasBackground()) {
      config.background = popup.getBackground() ?? undefined;
    }

    if(popup.hasButtons()) {
      config.buttons = popup.getButtons();
    }

    if(popup.hasElements()) {
      config.content = popup.getElements();
    }

    console.log('[WindowManager] Creating popup with config:', config);
    const frame = new PopupFrame(config, this.appRef, this.injector);
    this.addFrame(frame.getId(), frame);
    return frame;
  }

  /*
  * Erstellt ein neues Chatraum-Fenster und registriert dies zeitgleich im WindowManager.
  *
  * @praram packet WindowRoom
  * @praram client Client
  * @return ChatroomFrame
  */
  createChatroom(packet: WindowRoom, client: Client): ChatroomFrame {
    const name    = packet.getName() ?? 'chatroom-' + Math.random().toString(36).substr(2, 9);
    const existing = this.getChatroom(name);

    if(existing) {
      if(existing.isOpen()) {
        /* Bestehendes Fenster wiederverwenden (z.B. nach Reconnect/Relogin),
           damit nicht für denselben Raum ein zweites Popup entsteht.
           Listener werden geleert, damit der Caller seine Subscriptions
           sauber neu registrieren kann. Der bisherige Chatverlauf bleibt
           dabei bewusst erhalten - nur Features/Canvas werden zurückgesetzt,
           da das flüchtiger visueller Zustand ist. */
        existing.clearEventListeners();
        existing.removeAllFeatures();
        existing.resetCanvas();
        existing.setConnected(true);
        existing.focus();
        return existing;
      }

      /* Frame ist registriert, das Popup-Fenster aber zu — sauber wegräumen
         bevor ein neues erzeugt wird. */
      existing.close();
      this.frames.delete(name);
    }

    const config: PopupConfig = {
      id:     name,
      width:  800,
      height: 600
    };

    if(packet.hasTitle()) {
      config.title = packet.getTitle() ?? 'ChatroomFrame';
    }

    const chatroom = new ChatroomFrame(config, this.appRef, this.injector, client);
    this.addFrame(config.id, chatroom);
    return chatroom;
  }

  /*
  * Fügt ein neues Fenster zum WindowManager hinzu.
  *
  * @praram name string
  * @praram frame Frame
  */
  addFrame(name: string, frame: Frame): void {
    if(this.frames.has(name)) {
      console.warn(`Frame mit Name "${name}" existiert bereits und wird überschrieben.`);
      // @ToDo bad behavior!
    }

    this.frames.set(name, frame);
  }

  /*
  * Entfernt ein Fenster aus dem WindowManager.
  *
  * @praram name string
  * @return boolean
  */
  removeFrame(name: string): boolean {
    return this.frames.delete(name);
  }

  /*
  * Benennt ein Fenster im WindowManager um (z.B. nach einem WINDOW_ROOM_UPDATE).
  *
  * @praram oldName string
  * @praram newName string
  * @return boolean
  */
  renameFrame(oldName: string, newName: string): boolean {
    if(oldName === newName) {
      return true;
    }

    const frame = this.frames.get(oldName);

    if(!frame) {
      return false;
    }

    this.frames.delete(oldName);
    this.frames.set(newName, frame);
    frame.setId(newName);
    return true;
  }

  /*
  * Überprüft, ob ein Fenster im WindowManager existiert.
  *
  * @praram name string
  * @return boolean
  */
  existsFrame(name: string): boolean {
    return this.frames.has(name);
  }

  /*
  * Holt ein gespeichertes Fenster aus dem WindowManager.
  *
  * @praram name string
  * @return Frame | null
  */
  getFrame(name: string | null): Frame | null {
    if(!name) {
      return null;
    }

    const frame = this.frames.get(name);

    if(!frame) {
      return null;
    }

    return frame;
  }

  /*
  * Holt ein gespeichertes Popup-Fenster aus dem WindowManager.
  *
  * @praram name string
  * @return PopupFrame | null
  */
  getPopup(name: string | null): PopupFrame | null {
    if(!name) {
      return null;
    }

    const frame = this.frames.get(name);

    if(!(frame instanceof PopupFrame)) {
      return null;
    }

    return frame as PopupFrame;
  }

  /*
  * Erstellt ein neues Privatfenster und registriert dies zeitgleich im WindowManager.
  *
  * @praram username string  Username des Empfängers
  * @praram client Client
  * @return PrivateFrame
  */
  createPrivate(username: string, client: Client): PrivateFrame {
    const id = 'private-' + username;
    const config = {
      id,
      targetUsername: username,
      title: `Privat mit ${username}`,
      width: 500,
      height: 400
    };

    const frame = new PrivateFrame(config, this.appRef, this.injector, client);
    this.addFrame(id, frame);
    return frame;
  }

  /*
  * Holt ein gespeichertes Privatfenster aus dem WindowManager.
  *
  * @praram username string
  * @return PrivateFrame | null
  */
  getPrivate(username: string | null): PrivateFrame | null {
    if(!username) {
      return null;
    }

    const frame = this.frames.get('private-' + username);

    if(!(frame instanceof PrivateFrame)) {
      return null;
    }

    return frame as PrivateFrame;
  }

  /*
  * Holt ein gespeichertes Chatraum-Fenster aus dem WindowManager.
  *
  * @praram name string
  * @return ChatroomFrame | null
  */
  getChatroom(name: string | null): ChatroomFrame | null {
    if(!name) {
      return null;
    }

    const frame = this.frames.get(name);

    if(!(frame instanceof ChatroomFrame)) {
      return null;
    }

    return frame as ChatroomFrame;
  }

  /*
  * Holt alle gespeichertes Chatraum-Fenster aus dem WindowManager.
  *
  * @return ChatroomFrame[]
  */
  getAllChatrooms() {
    return Array.from(this.frames.values()).filter(frame => frame instanceof ChatroomFrame);
  }

  /*
  * Schließt alle Fenster im WindowManager.
  */
  closeAll(): void {
    this.frames.forEach(frame => frame.close());
    this.frames.clear();
  }

  /*
  * Holt alle Fensternamen aus dem WindowManager.
  *
  * @return string[]
  */
  getAllFrameNames(): string[] {
    return Array.from(this.frames.keys());
  }

  /*
  * Zählt alle Fensternamen im WindowManager.
  *
  * @return number
  */
  getFrameCount(): number {
    return this.frames.size;
  }
}

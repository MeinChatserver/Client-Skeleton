import {
  AfterViewChecked,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  ViewEncapsulation,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnDestroy,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { MessageInput } from './Components';
import { Client } from './Client';
import { ChatMessage, ChatMessageType } from './ChatMessage';
import { PrivateFrame } from './PrivateFrame';
import { ProfileOpen } from './Models/Network/ProfileOpen';
import { AutoScroll } from './Components/AutoScroll';

export const PRIVATE_STYLES = `
  body {
    margin: 0;
    padding: 0;
    height: 100%;
    overflow: hidden;
  }

  body main {
    display: flex;
    flex-direction: column;
    height: 100vh;
  }

  body main ui-output {
    flex: 1;
    overflow: hidden;
    background: var(--room-background, #FFFFFF);
    color: var(--room-foreground, #000000);
    display: flex;
    flex-direction: column;
    position: relative;
  }

  body main ui-output ui-messages {
    flex: 1;
    overflow-y: auto;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  body main ui-output ui-messages ui-text {
    display: block;
    line-height: 1.4;
    word-wrap: break-word;
  }

  body main ui-output ui-messages ui-text[data-type="action"] {
    font-style: italic;
    color: var(--room-blue, #888);
  }

  body main ui-output ui-messages ui-text[data-type="private"] .sender,
  body main ui-output ui-messages ui-text[data-type="public"] .sender {
    font-weight: bold;
  }

  body main ui-output ui-messages [data-action] {
    cursor: pointer;
  }

  body main ui-output ui-messages [data-action]:hover {
    color: var(--room-red);
    text-decoration: underline;
  }
`;

@Component({
  selector: 'private-component',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CommonModule, MessageInput, FormsModule],
  template: `
    <main>
      <ui-output>
        <ui-messages #messagesContainer (click)="onMessageClick($event)">
          @for (message of messages(); track $index) {
            <ui-text [attr.data-type]="getMessageType(message)" [innerHTML]="getMessageContent(message)"></ui-text>
          }
        </ui-messages>
      </ui-output>
      <ui-message-input #messageInput [placeholder]="'Gebe eine Nachricht ein...'" (keydown.enter)="onSendMessage()"></ui-message-input>
    </main>
  `,
  styles: []
})
export class PrivateComponent implements AfterViewChecked, OnDestroy {
  @Input() client!: Client;
  @Input() frame!: PrivateFrame;
  @Output() sendMessage = new EventEmitter<string>();

  @ViewChild('messagesContainer') messagesContainer?: ElementRef<HTMLElement>;
  @ViewChild('messageInput') messageInput?: any;

  messages = signal<ChatMessage[]>([]);
  private autoScroll: AutoScroll | null = null;
  private sanitizer = inject(DomSanitizer);
  private pendingScroll = false;

  initMessages(messages: ChatMessage[]): void {
    this.messages.set([...messages]);
    this.pendingScroll = true;
  }

  addMessage(message: ChatMessage): void {
    // Nach unten scrollt AutoScroll, aber nur, wenn man unten war.
    this.messages.update(msgs => [...msgs, message]);
  }

  clearMessages(): void {
    this.messages.set([]);
  }

  onSendMessage(): void {
    if(!this.messageInput) {
      return;
    }

    const value = this.messageInput.getValue().trim();

    if(value) {
      this.sendMessage.emit(value);
      (this.messageInput as any).sendMessage();
    }
  }

  onMessageClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;

    if(!target) {
      return;
    }

    const el = target.closest('[data-action]') as HTMLElement | null;

    if(!el) {
      return;
    }

    const action = el.getAttribute('data-action') || '';
    const [name, value] = action.split(':', 2);

    if(name.toLowerCase() === 'profile' && value) {
      event.preventDefault();
      event.stopPropagation();
      this.client.send(new ProfileOpen(value));
    }
  }

  ngOnDestroy(): void {
    this.autoScroll?.destroy();
    this.autoScroll = null;
  }

  ngAfterViewChecked(): void {
    if(!this.autoScroll && this.messagesContainer) {
      this.autoScroll = new AutoScroll(this.messagesContainer.nativeElement);
    }

    if(this.pendingScroll && this.autoScroll) {
      this.pendingScroll = false;
      this.autoScroll.keep(true);
    }
  }

  getMessageType(message: ChatMessage): string {
    return message.type.toLowerCase();
  }

  /**
   * Je Nachricht dasselbe SafeHtml-Objekt. Ein neues Objekt bei jeder Change Detection lässt Angular das
   * innerHTML jedes Mal neu setzen; Links werden dabei zwischen mousedown und mouseup ersetzt und der Klick geht verloren.
   */
  private contentCache = new WeakMap<ChatMessage, SafeHtml>();

  getMessageContent(message: ChatMessage): SafeHtml {
    let content = this.contentCache.get(message);

    if(!content) {
      content = this.buildMessageContent(message);
      this.contentCache.set(message, content);
    }

    return content;
  }

  private buildMessageContent(message: ChatMessage): SafeHtml {
    let html: string;

    switch(message.type) {
      case ChatMessageType.ACTION:
        html = message.message ?? '';
        break;
      case ChatMessageType.PUBLIC:
      case ChatMessageType.PRIVATE:
        html = `<span class="sender">${message.getUsername()}:</span> ${message.message}`;
        break;
      default:
        html = message.message ?? '';
    }

    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}

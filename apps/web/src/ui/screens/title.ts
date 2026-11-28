// Title screen: wordmark, name, character, Join with code (main), Create room, Settings. (No Solo practice
// button: the game still handles 'play:solo', but the menu does not offer it.)
import { BUILTIN_SKIN_PACKS, STARTER_SKIN_IDS, skinSwatch } from '@wobble/shared/assets/index';
import type { SkinDef } from '@wobble/shared/types';
import { LIMITS } from '@wobble/shared/constants';
import { button, h } from '../dom.ts';
import { isValidRoomCode, loadName, sanitizeName, sanitizeRoomCode, saveName } from '../settings.ts';
import { STRINGS } from '../strings.ts';
import type { CharacterChoice, TitleProps } from '../types.ts';
import { focusSoon, type Screen, type ScreenContext } from './context.ts';

/** The title screen, plus a way to show the racers' faces in the character picker once they are rendered. */
export interface TitleScreen extends Screen<TitleProps> {
  /** Face pictures by skin id (image URLs). */
  setFaces(faces: ReadonlyMap<string, string>): void;
}

export function createWordmark(doc: Document): HTMLElement {
  const letters = Array.from(STRINGS.wordmarkTop).map((ch, i) =>
    h(doc, 'span', { class: 'wr-mark-letter', style: `--i:${i}` }, ch),
  );
  return h(
    doc,
    'h1',
    { class: 'wr-mark', 'aria-label': STRINGS.appName },
    h(doc, 'span', { class: 'wr-mark-top', 'aria-hidden': 'true' }, ...letters),
    h(
      doc,
      'span',
      { class: 'wr-mark-bottom', 'aria-hidden': 'true' },
      h(doc, 'span', { class: 'wr-mark-badge' }, STRINGS.wordmarkBadge),
    ),
  );
}

export function createTitleScreen(ctx: ScreenContext): TitleScreen {
  const { doc, events, store } = ctx;
  const nameInput = h(doc, 'input', {
    id: 'wr-name',
    class: 'wr-input',
    type: 'text',
    maxlength: LIMITS.nameMax,
    autocomplete: 'nickname',
    autocapitalize: 'words',
    spellcheck: 'false',
    enterkeyhint: 'go',
    placeholder: STRINGS.namePlaceholder,
  });
  nameInput.value = loadName(store);
  const nameLabel = h(doc, 'label', { class: 'wr-label', for: 'wr-name' }, STRINGS.nameLabel);

  // Character picker: one card per racer (its name, and its face once the game has rendered it). The chosen
  // skin is remembered and sent to the room when you join or create a room.
  const SKIN_KEY = 'wr.skin';
  const choices: readonly CharacterChoice[] =
    ctx.characters ??
    STARTER_SKIN_IDS.map((id) => ({ skinId: id, name: BUILTIN_SKIN_PACKS.find((p) => p.id === id)?.name ?? id }));
  let skinId = choices[0]?.skinId ?? '';
  try {
    const saved = store?.getItem(SKIN_KEY);
    if (saved && choices.some((c) => c.skinId === saved)) skinId = saved;
  } catch {
    // storage blocked: first character
  }
  const facePics = new Map<string, HTMLElement>();
  const skinBtns = choices.map((c) => {
    const pack = BUILTIN_SKIN_PACKS.find((p) => p.id === c.skinId);
    const sw = pack ? skinSwatch(pack.data as SkinDef) : null;
    const b = button(doc, '', 'wr-theme-card wr-char-card', () => {
      skinId = c.skinId;
      try {
        store?.setItem(SKIN_KEY, c.skinId);
      } catch {
        // not remembered
      }
      skinBtns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    });
    b.title = c.name;
    b.setAttribute('aria-label', c.name);
    b.setAttribute('aria-pressed', String(c.skinId === skinId));
    b.style.setProperty('--card-color', sw?.colors[0] ?? '#ccc');
    const pic = h(doc, 'span', { class: 'wr-theme-pic wr-char-face', 'aria-hidden': 'true' });
    facePics.set(c.skinId, pic);
    b.append(pic, h(doc, 'span', { class: 'wr-theme-name' }, c.name));
    return b;
  });
  const skinField = h(
    doc,
    'div',
    { class: 'wr-field' },
    h(doc, 'span', { class: 'wr-label' }, 'Character'),
    h(doc, 'div', { class: 'wr-theme-grid', role: 'group', 'aria-label': 'Character' }, ...skinBtns),
  );

  const name = () => {
    const n = sanitizeName(nameInput.value);
    saveName(store, nameInput.value.trim() ? n : '');
    return n;
  };

  const codeInput = h(doc, 'input', {
    id: 'wr-code',
    class: 'wr-input wr-input-code',
    type: 'text',
    maxlength: 5,
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: 'false',
    enterkeyhint: 'go',
    inputmode: 'text',
    placeholder: STRINGS.codePlaceholder,
    'aria-describedby': 'wr-code-err',
  });
  const codeErr = h(doc, 'p', { id: 'wr-code-err', class: 'wr-field-error', role: 'alert' });
  codeInput.addEventListener('input', () => {
    const v = sanitizeRoomCode(codeInput.value);
    if (v !== codeInput.value) codeInput.value = v;
    codeErr.textContent = '';
  });
  const submitCode = () => {
    const code = sanitizeRoomCode(codeInput.value);
    if (!isValidRoomCode(code)) {
      codeErr.textContent = STRINGS.codeInvalid;
      codeInput.focus();
      return;
    }
    events.emit('play:join', { name: name(), code, skinId });
  };
  codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitCode();
  });

  // The main option, right under the name: the room code on the left, Join with code on the right.
  const joinBtn = button(doc, STRINGS.joinWithCode, 'wr-btn-primary wr-btn-big', submitCode);
  const joinRow = h(
    doc,
    'div',
    { class: 'wr-field wr-join-main' },
    h(doc, 'label', { class: 'wr-label', for: 'wr-code' }, STRINGS.codeLabel),
    h(doc, 'div', { class: 'wr-join-main-row' }, codeInput, joinBtn),
    codeErr,
  );

  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') codeInput.focus();
  });

  const el = h(
    doc,
    'section',
    { class: 'wr-screen wr-title', 'aria-label': STRINGS.appName },
    h(doc, 'div', { class: 'wr-title-brand' }, createWordmark(doc)),
    h(
      doc,
      'div',
      { class: 'wr-title-menu' },
      h(doc, 'div', { class: 'wr-field' }, nameLabel, nameInput),
      skinField,
      joinRow,
      button(doc, STRINGS.createRoom, '', () => events.emit('play:create', { name: name(), skinId })),
      button(doc, STRINGS.settings, '', () => ctx.open('settings')),
    ),
  );

  return {
    el,
    show(props) {
      nameLabel.textContent = props?.eventMode ? STRINGS.nameLabelEvent : STRINGS.nameLabel;
      if (props?.name != null) nameInput.value = sanitizeName(props.name, '');
      codeErr.textContent = '';
      focusSoon(codeInput);
    },
    setFaces(faces) {
      for (const [id, url] of faces) facePics.get(id)?.style.setProperty('--card-image', `url("${url}")`);
    },
  };
}

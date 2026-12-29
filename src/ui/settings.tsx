import { setSetting, settings } from '../app/store';
import { audio } from '../audio/audio';
import { VERSION, check, refresh, update, versionDate } from '../app/version';
import { howTo, install, installNow } from '../app/install';
import { Btn } from './bits';
function Install() {
  const k = install.value; if (k === 'app') return null;
  return <div class="ver"><div class="srow"><span>Install on this computer<small>Its own window and icon. Works without internet.</small></span>{k === 'ready' && <Btn class="gold" onClick={() => void installNow()}>Install</Btn>}</div>{k === 'done' && <p>Installed. Open it from your apps from now on.</p>}{k === 'how' && <p>{howTo()}</p>}</div>;
}
function Version() {
  const u = update.value, say = { idle: '', busy: 'Checking…', newest: 'This is the newest version.', offline: 'Could not check. Is the internet on?', nosave: 'Your game could not be saved, so nothing was changed.', found: 'A newer version is ready.' }[u.k];
  return <div class="ver"><div class="srow"><span>Version {VERSION.id}<small>{versionDate()}</small></span>{u.k === 'found' ? <Btn class="gold" onClick={() => void refresh()}>Save and update</Btn> : <Btn disabled={u.k === 'busy'} onClick={() => void check()}>Check for a newer version</Btn>}</div>{say && <p>{say}</p>}</div>;
}
const Slide = ({ label, k }: { label: string; k: 'music' | 'sfx' }) => <label class="srow"><span>{label}</span><input type="range" min="0" max="1" step="0.05" value={settings.value[k]} onInput={(e) => setSetting(k, +e.currentTarget.value)} onChange={() => { audio.unlock(); audio.play('built'); }} /><b>{Math.round(settings.value[k] * 100)}</b></label>;
const Tog = ({ label, k }: { label: string; k: 'edge' | 'hints' | 'autoQ' }) => <div class="srow"><span>{label}</span><span class="seg"><Btn on={!settings.value[k]} onClick={() => setSetting(k, false)}>Off</Btn><Btn on={settings.value[k]} onClick={() => setSetting(k, true)}>On</Btn></span></div>;
export function SettingsBox({ onQuality }: { onQuality?: (q: number) => void }) {
  const S = settings.value;
  return <div class="sets"><Slide label="Music" k="music" /><Slide label="Sounds" k="sfx" /><div class="srow"><span>Graphics</span><span class="seg">{['Light', 'Normal', 'High', 'Best'].map((t, i) => <Btn key={t} on={S.quality === i} onClick={() => { setSetting('quality', i); onQuality?.(i); }}>{t}</Btn>)}</span></div>
    <Tog label="Lower graphics if slow" k="autoQ" /><div class="srow"><span>Text size</span><span class="seg">{([['Normal', 1], ['Large', 1.12]] as const).map(([t, v]) => <Btn key={t} on={S.text === v} onClick={() => setSetting('text', v)}>{t}</Btn>)}</span></div><Tog label="Move at screen edges" k="edge" /><Tog label="Advisor tips" k="hints" /><Install /><Version /></div>;
}
const K: [string, string][] = [['W A S D', 'Move the camera'], ['Q E', 'Turn'], ['Wheel', 'Zoom'], ['Left click', 'Select, or drag a box'], ['Right click', 'Move or attack'], ['Right click a building', 'Send someone there, Shift sends five'], ['Ctrl + right click', 'March and fight'], ['B, then a letter', 'Build'], ['Shift + click + or −', 'Move five workers'], ['F', 'Attack toward'], ['X', 'Stop'], ['C and G', 'Stance and formation'], ['R and Z', 'Commander: rally, forced march'], ['U', 'Join or leave an army'], ['L', 'Select the whole army'], ['Shift + 1 to 9', 'Give the selected troops a number'], ['1 to 9', 'Select that group, twice to go there'], ['Tab', 'Next idle unit'], ['Space', 'Go to the last alarm'], ['T N M', 'Research, nations, economy'], ['K J V', 'Court, commanders, victory'], ['P + −', 'Pause and speed']];
export const HelpBox = () => <div class="keys">{K.map(([k, t]) => <p key={k}><kbd>{k}</kbd><span>{t}</span></p>)}</div>;

import React, { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import {
  Alert, Platform, StyleSheet, TextInput, TouchableOpacity, View, ScrollView, useColorScheme
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import ParallaxScrollView from '@/components/ParallaxScrollView';

type Entry = {
  id: string;
  date: string;
  energy: number; energyLabel: string;
  stress: number; stressLabel: string;
  sensory: number; sensoryLabel: string;
  sleep: number; sleepLabel: string;
  focus: number; focusLabel: string;
  mood: number;  moodLabel: string;
  sensations: string[];
  stressors: string[]; // NEW
};

// Panels that stay readable in dark mode
const Panel = (props: any) => <ThemedView lightColor="#fff" darkColor="#fff" {...props} />;
const TxtOnPanel = (props: any) => <ThemedText lightColor="#000" darkColor="#000" {...props} />;

const s = StyleSheet.create({
  reactLogo: { height: 178, width: 290, bottom: 0, left: 0, position: 'absolute' },

  input: { borderWidth: 1, borderColor: '#aaa', borderRadius: 10, padding: 10, backgroundColor: '#fff', color: '#000' },
  smallInput: { borderWidth: 1, borderColor: '#aaa', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#fff', color: '#000' },

  btn: { backgroundColor: '#222', paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
  smBtn: { width: 44, backgroundColor: '#222', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  smBtnText: { color: '#fff', fontWeight: '700' },

  card: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#ddd', marginTop: 8, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  infoBox: { backgroundColor: '#f0f0f0', borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 10 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gap8: { gap: 8 },
  sectionGap: { marginTop: 16 },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: '#aaa', backgroundColor: '#fff' },
  chipOn: { backgroundColor: '#a6c8ff', borderColor: '#3b6ef5' },
  catTitle: { marginTop: 6, marginBottom: 2, fontWeight: '700' },

  // Tiny toast
  toast: { position: 'absolute', left: 16, right: 16, bottom: 24, backgroundColor: '#111', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, opacity: 0.95 },
  toastText: { color: '#fff', textAlign: 'center', fontWeight: '700' },
});

const todayISO = () => new Date().toISOString().slice(0, 10);

// Anchors
const ENERGY_ANCHORS = [
  { at: 0, label: "Can’t get out of bed" },
  { at: 2, label: "Barely moving, stuck on sofa" },
  { at: 5, label: "Basics done, chores are effortful" },
  { at: 7, label: "Steady, functional" },
  { at: 10, label: "Overcharged, unstoppable" },
];
const STRESS_ANCHORS = [
  { at: 0, label: "Completely calm" },
  { at: 3, label: "Mild pressure in background" },
  { at: 5, label: "Noticeable tension, chores feel heavy" },
  { at: 7, label: "On edge, mind racing" },
  { at: 10, label: "Crisis mode, meltdown risk" },
];
const SENSORY_ANCHORS = [
  { at: 0, label: "Numb / under-responsive" },
  { at: 3, label: "Mildly irritated by strong inputs" },
  { at: 5, label: "Filtering okay, manageable" },
  { at: 7, label: "Distracted by noise/light, hard to focus" },
  { at: 10, label: "Overwhelmed, unbearable" },
];
const SLEEP_ANCHORS = [
  { at: 0, label: "Didn’t sleep at all" },
  { at: 3, label: "Shallow / restless, not restorative" },
  { at: 5, label: "Okay, somewhat refreshed" },
  { at: 7, label: "Solid sleep, functional" },
  { at: 10, label: "Deeply restful, woke refreshed" },
];
const FOCUS_ANCHORS = [
  { at: 0, label: "Can’t engage with anything" },
  { at: 3, label: "Flitting, tasks half-finished" },
  { at: 5, label: "Can do simple chores with cues" },
  { at: 7, label: "Steady focus, can finish tasks" },
  { at: 10, label: "Hyperfocus, laser sharp" },
];
const MOOD_ANCHORS = [
  { at: -5, label: "Deeply depressed, despairing" },
  { at: -2, label: "Flat, shut down" },
  { at: 0,  label: "Neutral" },
  { at: 2,  label: "Okay, light" },
  { at: 5,  label: "Joyful, buoyant" },
];

function nearestLabel(n: number, anchors: { at: number; label: string }[]) {
  return anchors.reduce((p, c) => Math.abs(c.at - n) < Math.abs(p.at - n) ? c : p).label;
}
const clamp01   = (v: string) => Math.max(0,  Math.min(10, Number(v || 0)));
const clampMood = (v: string) => Math.max(-5, Math.min(5,  Number(v || 0)));

// Body sensations
const SENSATION_CATALOGUE: { title: string; items: string[] }[] = [
  { title: 'Upper body', items: ['Tight chest', 'Racing heartbeat', 'Shallow breath', 'Throat lump', 'Jaw clenching'] },
  { title: 'Stomach / gut', items: ['Butterflies', 'Nausea', 'Knotted stomach', 'Bloating / fullness'] },
  { title: 'Muscles', items: ['Heavy limbs', 'Restless legs', 'Shaky hands', 'Tense shoulders', 'Achy joints'] },
  { title: 'Head / mind', items: ['Brain fog', 'Headache', 'Pressure behind eyes', 'Dizzy / floaty', 'Racing thoughts'] },
  { title: 'Nervous system', items: ['Cold hands / feet', 'Sweaty palms', 'Tingling', 'Hot flush', 'Freeze / numbness'] },
];

// NEW: stressor presets
const STRESSOR_PRESETS = ['Noise', 'Time pressure', 'Conflict', 'Masking', 'Admin', 'Poor sleep', 'Money worry', 'Travel', 'Heat', 'Crowding'];

export default function HomeScreen() {
  useColorScheme(); // keep themed backgrounds

  const [energy, setEnergy] = useState('5');
  const [stress, setStress] = useState('4');
  const [sensory, setSensory] = useState('5');
  const [sleep, setSleep]   = useState('5');
  const [focus, setFocus]   = useState('5');
  const [mood, setMood]     = useState('0');

  const [sensations, setSensations] = useState<string[]>([]);
  const [stressors, setStressors]   = useState<string[]>([]); // NEW
  const [customStressor, setCustomStressor] = useState('');   // NEW

  const [history, setHistory] = useState<Entry[]>([]);
  const [toast, setToast] = useState<string | null>(null);    // NEW tiny toast

  useEffect(() => { (async () => {
    try { const raw = await AsyncStorage.getItem('nc_entries'); if (raw) setHistory(JSON.parse(raw)); } catch {}
  })(); }, []);

  useEffect(() => { AsyncStorage.setItem('nc_entries', JSON.stringify(history)).catch(() => {}); }, [history]);

  const bump = (val: string, delta: number, min = 0, max = 10) =>
    String(Math.max(min, Math.min(max, Number(val || 0) + delta)));

  const eNum = clamp01(energy);
  const stNum = clamp01(stress);
  const seNum = clamp01(sensory);
  const slNum = clamp01(sleep);
  const fNum = clamp01(focus);
  const mNum = clampMood(mood);

  function toggle(list: string[], name: string, setter: (v: string[]) => void) {
    setter(list.includes(name) ? list.filter(x => x !== name) : [...list, name]);
  }

  function addCustomStressor() {
    const v = customStressor.trim();
    if (!v) return;
    if (!stressors.includes(v)) setStressors(prev => [...prev, v]);
    setCustomStressor('');
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 1400);
  }

  function save() {
    const entry: Entry = {
      id: String(Date.now()),
      date: todayISO(),
      energy: Math.round(eNum), energyLabel: nearestLabel(eNum, ENERGY_ANCHORS),
      stress: Math.round(stNum), stressLabel: nearestLabel(stNum, STRESS_ANCHORS),
      sensory: Math.round(seNum), sensoryLabel: nearestLabel(seNum, SENSORY_ANCHORS),
      sleep: Math.round(slNum),  sleepLabel: nearestLabel(slNum, SLEEP_ANCHORS),
      focus: Math.round(fNum),   focusLabel: nearestLabel(fNum, FOCUS_ANCHORS),
      mood:  Math.round(mNum),   moodLabel: nearestLabel(mNum, MOOD_ANCHORS),
      sensations: sensations.slice(),
      stressors:  stressors.slice(), // NEW
    };
    setHistory(prev => [entry, ...prev]);

    // reset inputs gently
    setEnergy('5'); setStress('4'); setSensory('5'); setSleep('5'); setFocus('5'); setMood('0');
    setSensations([]); setStressors([]); setCustomStressor('');
    showToast('Saved  -  nice one 🌱'); // dopamine ping
  }

  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: '#A1CEDC', dark: '#1D3D47' }}
      headerImage={<Image source={require('@/assets/images/partial-react-logo.png')} style={s.reactLogo} />}
    >
      <Panel style={{ marginTop: 8, padding: 10, borderRadius: 10 }}>
        <TxtOnPanel type="title">NeuroCycles – daily check in</TxtOnPanel>
      </Panel>

      <Metric title="Energy 0 - 10" value={energy} setValue={setEnergy}
        onMinus={() => setEnergy(v => bump(v, -1))}
        onPlus={() => setEnergy(v => bump(v, +1))}
        info={`Energy ${isNaN(eNum) ? '–' : eNum}  -  ${nearestLabel(eNum, ENERGY_ANCHORS)}`} />

      <Metric title="Stress 0 - 10" value={stress} setValue={setStress}
        onMinus={() => setStress(v => bump(v, -1))}
        onPlus={() => setStress(v => bump(v, +1))}
        info={`Stress ${isNaN(stNum) ? '–' : stNum}  -  ${nearestLabel(stNum, STRESS_ANCHORS)}`} />

      <Metric title="Sensory load 0 - 10" value={sensory} setValue={setSensory}
        onMinus={() => setSensory(v => bump(v, -1))}
        onPlus={() => setSensory(v => bump(v, +1))}
        info={`Sensory ${isNaN(seNum) ? '–' : seNum}  -  ${nearestLabel(seNum, SENSORY_ANCHORS)}`} />

      <Metric title="Sleep quality 0 - 10" value={sleep} setValue={setSleep}
        onMinus={() => setSleep(v => bump(v, -1))}
        onPlus={() => setSleep(v => bump(v, +1))}
        info={`Sleep ${isNaN(slNum) ? '–' : slNum}  -  ${nearestLabel(slNum, SLEEP_ANCHORS)}`} />

      <Metric title="Focus 0 - 10" value={focus} setValue={setFocus}
        onMinus={() => setFocus(v => bump(v, -1))}
        onPlus={() => setFocus(v => bump(v, +1))}
        info={`Focus ${isNaN(fNum) ? '–' : fNum}  -  ${nearestLabel(fNum, FOCUS_ANCHORS)}`} />

      <Metric title="Mood −5 - +5" value={mood} setValue={setMood}
        onMinus={() => setMood(v => bump(v, -1, -5, 5))}
        onPlus={() => setMood(v => bump(v, +1, -5, 5))}
        info={`Mood ${isNaN(mNum) ? '–' : mNum}  -  ${nearestLabel(mNum, MOOD_ANCHORS)}`} />

      {/* Body sensations */}
      <Panel style={{ marginTop: 16, padding: 12, borderRadius: 10 }}>
        <TxtOnPanel type="subtitle">Body sensations (tick any)</TxtOnPanel>
        <ScrollView horizontal={false} style={{ maxHeight: 220 }}>
          {SENSATION_CATALOGUE.map(cat => (
            <View key={cat.title} style={{ marginBottom: 8 }}>
              <TxtOnPanel style={s.catTitle}>{cat.title}</TxtOnPanel>
              <View style={s.chipRow}>
                {cat.items.map(item => {
                  const on = sensations.includes(item);
                  return (
                    <TouchableOpacity key={item} onPress={() => toggle(sensations, item, setSensations)} style={[s.chip, on && s.chipOn]}>
                      <TxtOnPanel>{item}</TxtOnPanel>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
      </Panel>

      {/* Stressors today */}
      <Panel style={{ marginTop: 16, padding: 12, borderRadius: 10 }}>
        <TxtOnPanel type="subtitle">Stressors today (tick any)</TxtOnPanel>
        <View style={s.chipRow}>
          {STRESSOR_PRESETS.map(tag => {
            const on = stressors.includes(tag);
            return (
              <TouchableOpacity key={tag} onPress={() => toggle(stressors, tag, setStressors)} style={[s.chip, on && s.chipOn]}>
                <TxtOnPanel>{tag}</TxtOnPanel>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* add your own */}
        <View style={[s.row, { marginTop: 10 }]}>
          <TextInput
            value={customStressor}
            onChangeText={setCustomStressor}
            placeholder="Add your own (e.g. school run)"
            placeholderTextColor="#666"
            style={[s.smallInput, { flex: 1 }]}
          />
          <TouchableOpacity onPress={addCustomStressor} style={[s.btn, { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 }]}>
            <ThemedText style={s.btnText}>Add</ThemedText>
          </TouchableOpacity>
        </View>

        {stressors.length > 0 && (
          <View style={[s.infoBox, { marginTop: 10 }]}>
            <TxtOnPanel>Selected: {stressors.join(', ')}</TxtOnPanel>
          </View>
        )}
      </Panel>

      {/* Save */}
      <ThemedView style={s.sectionGap}>
        <TouchableOpacity onPress={save} style={s.btn}>
          <ThemedText style={s.btnText}>Save</ThemedText>
        </TouchableOpacity>
      </ThemedView>

      {/* History */}
      <ThemedView style={s.sectionGap}>
        <ThemedText type="subtitle">History</ThemedText>
        {history.length === 0 ? (
          <ThemedText>No entries yet.</ThemedText>
        ) : (
          history.map(item => (
            <Panel key={item.id} style={s.card}>
              <TxtOnPanel style={{ fontWeight: '700' }}>{item.date}</TxtOnPanel>
              <TxtOnPanel>Energy {item.energy}  -  {item.energyLabel}</TxtOnPanel>
              <TxtOnPanel>Stress {item.stress}  -  {item.stressLabel}</TxtOnPanel>
              <TxtOnPanel>Sensory {item.sensory}  -  {item.sensoryLabel}</TxtOnPanel>
              <TxtOnPanel>Sleep {item.sleep}  -  {item.sleepLabel}</TxtOnPanel>
              <TxtOnPanel>Focus {item.focus}  -  {item.focusLabel}</TxtOnPanel>
              <TxtOnPanel>Mood {item.mood}  -  {item.moodLabel}</TxtOnPanel>
              {item.sensations.length > 0 && <TxtOnPanel>Body sensations: {item.sensations.join(', ')}</TxtOnPanel>}
              {item.stressors.length  > 0 && <TxtOnPanel>Stressors: {item.stressors.join(', ')}</TxtOnPanel>}
            </Panel>
          ))
        )}
      </ThemedView>

      {/* Tiny toast */}
      {toast && (
        <View style={s.toast}>
          <ThemedText style={s.toastText}>{toast}</ThemedText>
        </View>
      )}
    </ParallaxScrollView>
  );
}

function Metric({
  title, value, setValue, onMinus, onPlus, info
}: {
  title: string; value: string; setValue: (s: string) => void; onMinus: () => void; onPlus: () => void; info: string;
}) {
  return (
    <Panel style={{ marginTop: 16, padding: 12, borderRadius: 10 }}>
      <TxtOnPanel type="subtitle">{title}</TxtOnPanel>
      <View style={s.row}>
        <TouchableOpacity onPress={onMinus} style={s.smBtn}><ThemedText style={s.smBtnText}>−</ThemedText></TouchableOpacity>
        <TextInput
          value={value}
          onChangeText={setValue}
          keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
          style={[s.input, { flex: 1 }]}
          placeholder="number"
          placeholderTextColor="#666"
          maxLength={5}
        />
        <TouchableOpacity onPress={onPlus} style={s.smBtn}><ThemedText style={s.smBtnText}>+</ThemedText></TouchableOpacity>
      </View>
      <View style={s.infoBox}><TxtOnPanel>{info}</TxtOnPanel></View>
    </Panel>
  );
}

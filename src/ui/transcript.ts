export interface Caption { speaker: string; words: string; source: string }
export class Transcript {
  readonly recent: Caption[] = [];
  record(speaker: string, words: string, source = '') {
    const last = this.recent[0];
    if (!words.trim() || last && last.words === words && last.speaker === speaker && last.source === source) return;
    this.recent.unshift({ speaker, words, source });
    if (this.recent.length > 60) this.recent.pop();
  }
}

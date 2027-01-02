/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type * as Misskey from 'misskey-js';
import { $i } from '@/i.js';
import { instance } from '@/instance.js';

export const basicTimelineTypes = [
	'mine',
	'home',
	'local',
	'global',
] as const;

export type BasicTimelineType = typeof basicTimelineTypes[number];

export function isBasicTimeline(timeline: string): timeline is BasicTimelineType {
	return basicTimelineTypes.includes(timeline as BasicTimelineType);
}

export function basicTimelineIconClass(timeline: BasicTimelineType): string {
	switch (timeline) {
		case 'mine':
			return 'ti ti-user';
		case 'home':
			return 'ti ti-home';
		case 'local':
			return 'ti ti-planet';
		case 'global':
			return 'ti ti-whirl';
	}
}

export function isAvailableBasicTimeline(timeline: BasicTimelineType | undefined | null): boolean {
	switch (timeline) {
		case 'mine':
		case 'home':
			return $i != null;
		case 'local':
			return ($i == null && instance.policies.ltlAvailable) || ($i != null && $i.policies.ltlAvailable);
		case 'global':
			return ($i == null && instance.policies.gtlAvailable) || ($i != null && $i.policies.gtlAvailable);
		default:
			return false;
	}
}

export function availableBasicTimelines(): BasicTimelineType[] {
	return basicTimelineTypes.filter(isAvailableBasicTimeline);
}

export function hasWithReplies(timeline: BasicTimelineType | undefined | null): boolean {
	return timeline === 'mine' || timeline === 'local';
}

/** ホームタイムラインのストリームに流れてきたノートを、自分の投稿のタイムラインに表示すべきか (users/notes の取得条件に合わせる) */
export function isNoteForMyTimeline(note: Misskey.entities.Note, myId: string, withReplies: boolean): boolean {
	if (note.userId !== myId) return false;
	if (note.channelId != null) return false;
	if (!withReplies && note.reply != null && note.reply.userId !== myId) return false;
	return true;
}

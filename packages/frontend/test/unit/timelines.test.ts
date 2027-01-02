/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { beforeEach, describe, expect, test, vi } from 'vitest';
import type * as Misskey from 'misskey-js';

const state = vi.hoisted(() => ({
	$i: null as { id: string; policies: { ltlAvailable: boolean; gtlAvailable: boolean } } | null,
}));

vi.mock('@/i.js', () => ({ get $i() { return state.$i; } }));
vi.mock('@/instance.js', () => ({ instance: { policies: { ltlAvailable: true, gtlAvailable: true } } }));

import { availableBasicTimelines, isBasicTimeline, isNoteForMyTimeline } from '@/timelines.js';

describe('availableBasicTimelines', () => {
	beforeEach(() => {
		state.$i = null;
	});

	test('ログイン中は自分のTLがホームの左に並ぶ', () => {
		state.$i = { id: 'alice', policies: { ltlAvailable: true, gtlAvailable: true } };
		expect(availableBasicTimelines()).toEqual(['mine', 'home', 'local', 'global']);
	});

	test('未ログインでは自分のTLとホームは出ない', () => {
		expect(availableBasicTimelines()).toEqual(['local', 'global']);
	});

	test('廃止したソーシャルは基本TLとして扱わない', () => {
		expect(isBasicTimeline('social')).toBe(false);
	});
});

describe('isNoteForMyTimeline', () => {
	const note = (props: object) => ({ userId: 'alice', ...props }) as Misskey.entities.Note;

	test('自分の投稿だけを通す', () => {
		expect(isNoteForMyTimeline(note({}), 'alice', false)).toBe(true);
		expect(isNoteForMyTimeline(note({ userId: 'bob' }), 'alice', true)).toBe(false);
	});

	test('他人への返信は withReplies のときだけ通す', () => {
		const reply = note({ reply: { userId: 'bob' } });
		expect(isNoteForMyTimeline(reply, 'alice', false)).toBe(false);
		expect(isNoteForMyTimeline(reply, 'alice', true)).toBe(true);
	});

	test('自分への返信は常に通す', () => {
		expect(isNoteForMyTimeline(note({ reply: { userId: 'alice' } }), 'alice', false)).toBe(true);
	});

	test('チャンネルへの投稿は通さない', () => {
		expect(isNoteForMyTimeline(note({ channelId: 'ch' }), 'alice', true)).toBe(false);
	});
});

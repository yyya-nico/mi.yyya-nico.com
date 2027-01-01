/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { afterEach, describe, expect, test, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive } from 'vue';
import { cleanup, fireEvent, render } from '@testing-library/vue';
import type { UploaderItem } from '@/composables/use-uploader.js';
import { getUploadName } from '@/composables/use-uploader.js';
import MkUploaderItems from '@/components/MkUploaderItems.vue';
import XName from '@/components/MkUploaderItems.Name.vue';

vi.mock('@/os.js', () => ({}));

function setup(override: Partial<UploaderItem> = {}) {
	const item = reactive({
		id: 'a',
		name: 'photo.png',
		suffix: '',
		preprocessing: false,
		uploading: false,
		uploaded: null,
		...override,
	}) as UploaderItem;
	const onRename = vi.fn((name: string) => { item.name = name; });
	const { container } = render(XName, { props: { item, onRename } });
	const input = container.querySelector('input')!;
	return { item, input, onRename };
}

afterEach(() => {
	cleanup();
	window.document.body.replaceChildren();
});

describe('Inline renaming of upload items', () => {
	test('commits on Enter exactly once and keeps the extension', async () => {
		const { item, input, onRename } = setup();
		expect(input.value).toBe('photo');
		input.focus();
		await fireEvent.update(input, 'cat');
		expect(item.name).toBe('photo.png');
		await fireEvent.keyDown(input, { key: 'Enter' });
		expect(item.name).toBe('cat.png');
		expect(onRename).toHaveBeenCalledTimes(1);
		expect(window.document.activeElement).not.toBe(input);
	});

	test('commits on blur', async () => {
		const { item, input } = setup();
		input.focus();
		await fireEvent.update(input, 'cat');
		input.blur();
		expect(item.name).toBe('cat.png');
	});

	test('reverts on Escape without letting the key reach parent hotkeys', async () => {
		const { input, onRename } = setup();
		const onDocumentKeydown = vi.fn();
		window.document.addEventListener('keydown', onDocumentKeydown);
		input.focus();
		await fireEvent.update(input, 'cat');
		await fireEvent.keyDown(input, { key: 'Escape' });
		window.document.removeEventListener('keydown', onDocumentKeydown);
		expect(input.value).toBe('photo');
		expect(onRename).not.toHaveBeenCalled();
		expect(onDocumentKeydown).not.toHaveBeenCalled();
		expect(window.document.activeElement).not.toBe(input);
	});

	test('ignores Enter and Escape during IME composition', async () => {
		const { input, onRename } = setup();
		input.focus();
		await fireEvent.update(input, 'ねこ');
		await fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
		await fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
		expect(input.value).toBe('ねこ');
		expect(window.document.activeElement).toBe(input);
		expect(onRename).not.toHaveBeenCalled();
	});

	test('reverts to the original name when left blank', async () => {
		const { input, onRename } = setup();
		input.focus();
		await fireEvent.update(input, '  ');
		input.blur();
		await nextTick();
		expect(input.value).toBe('photo');
		expect(onRename).not.toHaveBeenCalled();
	});

	test('commits before the click handler of another button runs', async () => {
		const { item, input } = setup();
		const button = window.document.createElement('button');
		window.document.body.append(button);
		let nameOnClick: string | null = null;
		button.addEventListener('click', () => { nameOnClick = item.name; });
		input.focus();
		await fireEvent.update(input, 'cat');
		await fireEvent.click(button);
		expect(nameOnClick).toBe('cat.png');
	});

	test('does not bake the suffix added by compression into the name', async () => {
		const { item, input } = setup({ suffix: '.webp' });
		expect(input.value).toBe('photo.png');
		input.focus();
		await fireEvent.update(input, 'cat');
		input.blur();
		expect(item.name).toBe('cat');
		expect(getUploadName(item)).toBe('cat.webp');
	});

	test('is read-only while the item cannot be renamed', () => {
		expect(setup({ uploading: true }).input.readOnly).toBe(true);
		expect(setup({ preprocessing: true }).input.readOnly).toBe(true);
	});
});

describe('Autofocus after adding upload items', () => {
	function uploadItem(id: string, preprocessing = false) {
		return {
			id, name: `${id}.png`, suffix: '', preprocessing, uploading: false, uploaded: null, uploadFailed: false,
			progress: null, preprocessProgress: null, thumbnail: null, objectUrl: '',
			file: new File(['x'], `${id}.png`, { type: 'image/png' }),
		} as unknown as UploaderItem;
	}

	// 投稿フォームと同様に、アイテムが追加されてはじめて一覧がマウントされる
	async function setupList(initial: UploaderItem[], autofocusName = true) {
		const textarea = window.document.createElement('textarea');
		window.document.body.append(textarea);
		textarea.focus();
		const items = reactive([]) as UploaderItem[];
		const { container } = render(defineComponent(() => () => h('div', items.length > 0 ? [h(MkUploaderItems, { items, autofocusName })] : [])), {
			global: { directives: { panel: {} }, stubs: { MkButton: true, MkLoading: true, MkSystemIcon: true } },
		});
		items.push(...initial);
		await nextTick();
		return { items, textarea, inputs: () => Array.from(container.querySelectorAll('input')) };
	}

	test('focuses the first added item, then returns focus on Enter', async () => {
		const { items, textarea, inputs } = await setupList([uploadItem('a'), uploadItem('b')]);
		await nextTick();
		expect(window.document.activeElement).toBe(inputs()[0]);
		await fireEvent.update(inputs()[0], 'cat');
		await fireEvent.keyDown(inputs()[0], { key: 'Enter' });
		expect(items[0].name).toBe('cat.png');
		expect(window.document.activeElement).toBe(textarea);

		items.push(uploadItem('c'), uploadItem('d'));
		await nextTick();
		await nextTick();
		expect(window.document.activeElement).toBe(inputs()[2]);
	});

	test('returns focus to the original element even if another item was added while editing', async () => {
		const { items, textarea, inputs } = await setupList([uploadItem('a')]);
		items.push(uploadItem('b'));
		await nextTick();
		await nextTick();
		expect(window.document.activeElement).toBe(inputs()[1]);
		await fireEvent.keyDown(inputs()[1], { key: 'Escape' });
		expect(window.document.activeElement).toBe(textarea);
	});

	test('waits for preprocessing to finish', async () => {
		const { items, textarea, inputs } = await setupList([uploadItem('a', true)]);
		await nextTick();
		expect(window.document.activeElement).toBe(textarea);
		items[0].preprocessing = false;
		await nextTick();
		expect(window.document.activeElement).toBe(inputs()[0]);
	});

	test('does not steal focus once the user has started typing elsewhere', async () => {
		const { items, textarea } = await setupList([uploadItem('a', true)]);
		await fireEvent.keyDown(textarea, { key: 'x' });
		items[0].preprocessing = false;
		await nextTick();
		expect(window.document.activeElement).toBe(textarea);
	});

	test('does nothing unless enabled', async () => {
		const { textarea } = await setupList([uploadItem('a')], false);
		await nextTick();
		expect(window.document.activeElement).toBe(textarea);
	});
});

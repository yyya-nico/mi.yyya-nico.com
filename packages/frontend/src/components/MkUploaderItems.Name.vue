<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.root">
	<span :class="[$style.field, { [$style.editable]: !readonly }]">
		<!-- 入力内容に合わせて入力欄の幅を決めるための、見えない複製 -->
		<span :class="$style.sizer" aria-hidden="true">{{ draft }}</span>
		<input
			ref="inputEl"
			v-model="draft"
			:class="$style.input"
			type="text"
			size="1"
			:readonly="readonly"
			:aria-label="i18n.ts.fileName"
			autocomplete="off"
			spellcheck="false"
			enterkeyhint="done"
			@focus="onFocus"
			@blur="onBlur"
			@keydown="onKeydown"
			@contextmenu="onContextmenu"
		>
	</span>
	<span v-if="nameParts.extension != null" :class="$style.extension">{{ nameParts.extension }}</span>
</div>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import type { UploaderItem } from '@/composables/use-uploader.js';
import { getUploadNameParts, getRenamedUploadName } from '@/composables/use-uploader.js';
import { i18n } from '@/i18n.js';

const props = defineProps<{
	item: UploaderItem;
	/** trueの間に編集可能になったら、入力欄にフォーカスする */
	shouldFocus?: boolean;
}>();

const emit = defineEmits<{
	(ev: 'rename', name: string): void;
	/** キー操作で編集を終えるとき、フォーカスが外れる前に発火する */
	(ev: 'finish'): void;
}>();

const inputEl = useTemplateRef('inputEl');
const nameParts = computed(() => getUploadNameParts(props.item));
const readonly = computed(() => props.item.preprocessing || props.item.uploading || props.item.uploaded != null);
const draft = ref(nameParts.value.baseName);

watch(() => nameParts.value.baseName, reset);

function reset() {
	draft.value = nameParts.value.baseName;
}

function autofocus() {
	if (!props.shouldFocus || readonly.value || inputEl.value == null) return;
	inputEl.value.focus();
	inputEl.value.select();
}

onMounted(autofocus);
watch([() => props.shouldFocus, readonly], autofocus, { flush: 'post' });

function onFocus() {
	window.addEventListener('click', onWindowClick, { capture: true });
}

function onBlur() {
	window.removeEventListener('click', onWindowClick, { capture: true });

	const baseName = draft.value.trim();
	if (!readonly.value && baseName !== '' && baseName !== nameParts.value.baseName) {
		emit('rename', getRenamedUploadName(props.item, baseName));
	}
	reset();
}

// iOSではボタンをタップしても入力欄のフォーカスが外れないことがあるため、
// 投稿ボタンなどの処理より先に確定させる
function onWindowClick(ev: MouseEvent) {
	// 入力欄を含む要素がtargetの場合は、文字列選択のドラッグが欄外で終わったときなので無視する
	if (ev.target instanceof Node && ev.target.contains(inputEl.value)) return;
	inputEl.value?.blur();
}

function onKeydown(ev: KeyboardEvent) {
	// IMEの変換確定・取り消しは無視する
	if (ev.isComposing || ev.key === 'Process' || ev.keyCode === 229) return;
	if (ev.key !== 'Enter' && ev.key !== 'Escape') return;

	// blur後に親のホットキーが反応し、投稿フォームごと閉じてしまうのを防ぐ
	ev.preventDefault();
	ev.stopPropagation();

	if (ev.key === 'Escape') reset();
	emit('finish');
	inputEl.value?.blur();
}

function onContextmenu(ev: Event) {
	// 編集できるときは、貼り付けなどができるブラウザ標準のメニューを優先する
	if (!readonly.value) ev.stopPropagation();
}

onBeforeUnmount(() => {
	window.removeEventListener('click', onWindowClick, { capture: true });
});
</script>

<style lang="scss" module>
.root {
	display: flex;
	flex: 0 1 auto;
	min-width: 0;
}

.field {
	display: grid;
	flex: 0 1 auto;
	min-width: 1em;
	border-radius: 4px;

	&.editable:hover,
	&.editable:focus-within {
		background: var(--MI_THEME-buttonBg);
	}
}

.sizer,
.input {
	grid-area: 1 / 1;
	box-sizing: border-box;
	min-width: 0;
	padding: 0 2px;
	font: inherit;
	letter-spacing: inherit;
	white-space: pre;
}

.sizer {
	visibility: hidden;
	overflow: hidden;
}

.input {
	width: 100%;
	margin: 0;
	border: none;
	border-radius: 0;
	outline: none;
	background: transparent;
	color: inherit;
	text-overflow: ellipsis;

	&:read-only {
		cursor: default;
	}
}

.extension {
	flex-shrink: 0;
	max-width: 50%;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	opacity: 0.5;
}
</style>

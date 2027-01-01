<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div ref="rootEl" :class="$style.root" class="_gaps_s" @focusout="onFocusout">
	<div
		v-for="item in items"
		:key="item.id"
		v-panel
		:class="[$style.item, { [$style.itemWaiting]: item.preprocessing, [$style.itemCompleted]: item.uploaded, [$style.itemFailed]: item.uploadFailed }]"
		:style="{
			'--p': item.progress != null ? `${item.progress.value / item.progress.max * 100}%` : '0%',
			'--pp': item.preprocessProgress != null ? `${item.preprocessProgress * 100}%` : '100%',
		}"
		@contextmenu.prevent.stop="onContextmenu(item, $event)"
	>
		<div :class="$style.itemInner">
			<div :class="$style.itemActionWrapper">
				<MkButton :iconOnly="true" rounded @click="emit('showMenu', item, $event)"><i class="ti ti-dots"></i></MkButton>
			</div>
			<div :class="$style.itemThumbnail" :style="{ backgroundImage: `url(${ item.thumbnail })` }" @click="onThumbnailClick(item, $event)"></div>
			<div :class="$style.itemBody">
				<div :class="$style.itemName">
					<i v-if="item.isSensitive" style="color: var(--MI_THEME-warn); margin-right: 0.5em;" class="ti ti-eye-exclamation"></i>
					<XName :item="item" :shouldFocus="item.id === itemIdToFocus" @rename="name => item.name = name" @finish="returnFocus"/>
				</div>
				<div :class="$style.itemInfo">
					<span>{{ item.file.type }}</span>
					<span v-if="item.compressedSize">({{ i18n.tsx._uploader.compressedToX({ x: bytes(item.compressedSize) }) }} = {{ i18n.tsx._uploader.savedXPercent({ x: Math.round((1 - item.compressedSize / item.file.size) * 100) }) }})</span>
					<span v-else>{{ bytes(item.file.size) }}</span>
					<span v-if="item.preprocessing">{{ i18n.ts.preprocessing }}<MkLoading inline em style="margin-left: 0.5em;"/></span>
				</div>
				<div>
				</div>
			</div>
			<div :class="$style.itemIconWrapper">
				<MkSystemIcon v-if="item.uploading" :class="$style.itemIcon" type="waiting"/>
				<MkSystemIcon v-else-if="item.uploaded" :class="$style.itemIcon" type="success"/>
				<MkSystemIcon v-else-if="item.uploadFailed" :class="$style.itemIcon" type="error"/>
			</div>
		</div>
	</div>
</div>
</template>

<script lang="ts" setup>
import { onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { isLink } from '@@/js/is-link.js';
import type { UploaderItem } from '@/composables/use-uploader.js';
import { getUploadName } from '@/composables/use-uploader.js';
import { i18n } from '@/i18n.js';
import XName from '@/components/MkUploaderItems.Name.vue';
import MkButton from '@/components/MkButton.vue';
import { getHTMLElementOrNull } from '@/utility/get-dom-node-or-null.js';
import { isPreviewable, getType } from '@/utility/lightbox.js';
import bytes from '@/filters/bytes.js';
import * as os from '@/os.js';
import type { Content } from '@/components/MkLightbox.item.vue';

const props = defineProps<{
	items: UploaderItem[];
	/** アイテムが追加されたとき、その名前欄にフォーカスする */
	autofocusName?: boolean;
}>();

const emit = defineEmits<{
	(ev: 'showMenu', item: UploaderItem, event: PointerEvent): void;
	(ev: 'showMenuViaContextmenu', item: UploaderItem, event: PointerEvent): void;
}>();

// 名前は圧縮などの前処理が終わるまで編集できないので、フォーカスも終わるまで待つ。
// その間にユーザーが別の操作を始めた場合は、邪魔しないように取りやめる
const itemIdToFocus = ref<string | null>(null);

// 自動フォーカスで奪ったフォーカスを、編集後に返す先 (本文など)
let returnFocusTo: HTMLElement | null = null;
const rootEl = useTemplateRef('rootEl');

function returnFocus() {
	returnFocusTo?.focus();
}

function onFocusout(ev: FocusEvent) {
	// 名前欄どうしの移動では返す先を保つ
	if (ev.relatedTarget instanceof Node && rootEl.value?.contains(ev.relatedTarget)) return;
	returnFocusTo = null;
}

function cancelAutofocus() {
	itemIdToFocus.value = null;
	window.removeEventListener('keydown', cancelAutofocus, { capture: true });
	window.removeEventListener('pointerdown', cancelAutofocus, { capture: true });
}

watch(() => props.items.map(item => item.id), (ids, oldIds) => {
	if (!props.autofocusName) return;
	const addedId = ids.find(id => !oldIds?.includes(id));
	if (addedId == null) return;

	itemIdToFocus.value = addedId;
	const activeEl = getHTMLElementOrNull(window.document.activeElement);
	if (!rootEl.value?.contains(activeEl)) returnFocusTo = activeEl;
	window.addEventListener('keydown', cancelAutofocus, { capture: true });
	window.addEventListener('pointerdown', cancelAutofocus, { capture: true });
}, { immediate: true });

onBeforeUnmount(cancelAutofocus);

function onContextmenu(item: UploaderItem, ev: PointerEvent) {
	if (ev.target && isLink(ev.target as HTMLElement)) return;
	if (window.getSelection()?.toString() !== '') return;

	emit('showMenuViaContextmenu', item, ev);
}

async function onThumbnailClick(item: UploaderItem, ev: PointerEvent) {
	if (isPreviewable(item.file.type)) {
		const contents = props.items
			.filter(item => isPreviewable(item.file.type))
			.map<Content>(item => ({
				id: item.id,
				type: getType(item.file.type),
				url: item.objectUrl,
				thumbnailUrl: item.thumbnail,
				filename: getUploadName(item),
			}));

		const { dispose } = await os.popupAsyncWithDialog(import('@/components/MkLightbox.vue').then(x => x.default), {
			defaultIndex: contents.findIndex(content => content.id === item.id),
			contents: contents,
		}, {
			closed: () => dispose(),
		});
	}
}
</script>

<style lang="scss" module>
.root {
	position: relative;
}

.item {
	position: relative;
	border-radius: 10px;
	overflow: clip;

	&::before {
		content: '';
		display: block;
		position: absolute;
		top: 0;
		left: 0;
		width: var(--p);
		height: 100%;
		background: color(from var(--MI_THEME-accent) srgb r g b / 0.5);
		transition: width 0.2s ease, left 0.2s ease;
	}

	&.itemWaiting {
		&::after {
			--c: color(from var(--MI_THEME-accent) srgb r g b / 0.25);

			content: '';
			display: block;
			position: absolute;
			top: 0;
			left: 0;
			width: var(--pp, 100%);
			height: 100%;
			background: linear-gradient(-45deg, transparent 25%, var(--c) 25%,var(--c) 50%, transparent 50%, transparent 75%, var(--c) 75%, var(--c));
			background-size: 25px 25px;
			animation: stripe .8s infinite linear;
		}
	}

	&.itemCompleted {
		&::before {
			left: 100%;
			width: var(--p);
		}

		.itemBody {
			color: var(--MI_THEME-accent);
		}
	}

	&.itemFailed {
		.itemBody {
			color: var(--MI_THEME-error);
		}
	}
}

@keyframes stripe {
	0% { background-position-x: 0; }
	100% { background-position-x: -25px; }
}

.itemInner {
	position: relative;
	z-index: 1;
	padding: 8px 16px;
	display: flex;
	align-items: center;
	gap: 12px;
}

.itemThumbnail {
	width: 70px;
	height: 70px;
	background-color: var(--MI_THEME-bg);
	background-size: contain;
	background-position: center;
	background-repeat: no-repeat;
	border-radius: 6px;
}

.itemBody {
	flex: 1;
	min-width: 0;
}

.itemName {
	display: flex;
	align-items: center;
}

.itemInfo {
	opacity: 0.7;
	margin-top: 4px;
	font-size: 90%;
	display: flex;
	gap: 8px;
}

.itemIcon {
	width: 35px;
}

@container (max-width: 500px) {
	.itemInner {
		flex-direction: column;
		gap: 8px;
	}

	.itemBody {
		font-size: 90%;
		text-align: center;
		width: 100%;
		min-width: 0;
	}

	.itemActionWrapper {
		position: absolute;
		top: 8px;
		left: 8px;
	}

	.itemName,
	.itemInfo {
		justify-content: center;
	}

	.itemIconWrapper {
		position: absolute;
		top: 8px;
		right: 8px;
	}
}
</style>

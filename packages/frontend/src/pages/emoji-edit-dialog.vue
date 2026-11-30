<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<MkWindow
	ref="windowEl"
	:initialWidth="400"
	:initialHeight="500"
	:canResize="true"
	@close="windowEl?.close()"
	@closed="emit('closed')"
>
	<template v-if="emoji" #header>:{{ emoji.name }}:</template>
	<template v-else #header>New emoji</template>

	<div style="display: flex; flex-direction: column; min-height: 100%;">
		<MkTabs
			v-model:tab="tab"
			centered
			:tabs="[
				{
					key: 'edit',
					title: i18n.ts.edit,
					icon: 'ti ti-pencil',
				},
				{
					key: 'sticker',
					title: i18n.ts.upload,
					icon: 'ti ti-sticker',
				},
			]"
		/>
		<div class="_spacer" style="--MI_SPACER-min: 20px; --MI_SPACER-max: 28px; flex-grow: 1;">
			<div v-if="tab === 'edit'" class="_gaps_m">
				<div v-if="imgUrl != null" :class="$style.imgs">
					<div style="background: #000;" :class="$style.imgContainer">
						<img :src="imgUrl" :class="$style.img"/>
					</div>
					<div style="background: #222;" :class="$style.imgContainer">
						<img :src="imgUrl" :class="$style.img"/>
					</div>
					<div style="background: #ddd;" :class="$style.imgContainer">
						<img :src="imgUrl" :class="$style.img"/>
					</div>
					<div style="background: #fff;" :class="$style.imgContainer">
						<img :src="imgUrl" :class="$style.img"/>
					</div>
				</div>
				<MkButton rounded style="margin: 0 auto;" @click="changeImage">{{ i18n.ts.selectFile }}</MkButton>
				<MkInput v-model="name" pattern="[a-z0-9_]" autocapitalize="off">
					<template #label>{{ i18n.ts.name }}</template>
				</MkInput>
				<MkInput v-model="category" :datalist="customEmojiCategories.filter(x => x != null)">
					<template #label>{{ i18n.ts.category }}</template>
				</MkInput>
				<MkInput v-model="aliases" autocapitalize="off">
					<template #label>{{ i18n.ts.tags }}</template>
					<template #caption>
						{{ i18n.ts.theKeywordWhenSearchingForCustomEmoji }}<br/>
						{{ i18n.ts.setMultipleBySeparatingWithSpace }}
					</template>
				</MkInput>
				<MkInput v-model="license" :mfmAutocomplete="true">
					<template #label>{{ i18n.ts.license }}</template>
				</MkInput>
				<MkFolder>
					<template #label>{{ i18n.ts.rolesThatCanBeUsedThisEmojiAsReaction }}</template>
					<template #suffix>{{ rolesThatCanBeUsedThisEmojiAsReaction.length === 0 ? i18n.ts.all : rolesThatCanBeUsedThisEmojiAsReaction.length }}</template>

					<div class="_gaps">
						<MkButton rounded @click="addRole"><i class="ti ti-plus"></i> {{ i18n.ts.add }}</MkButton>

						<div v-for="role in rolesThatCanBeUsedThisEmojiAsReaction" :key="role.id" :class="$style.roleItem">
							<MkRolePreview :class="$style.role" :role="role" :forModeration="true" :detailed="false" style="pointer-events: none;"/>
							<button v-if="role.target === 'manual'" class="_button" :class="$style.roleUnassign" @click="removeRole(role)"><i class="ti ti-x"></i></button>
							<button v-else class="_button" :class="$style.roleUnassign" disabled><i class="ti ti-ban"></i></button>
						</div>

						<MkInfo>{{ i18n.ts.rolesThatCanBeUsedThisEmojiAsReactionEmptyDescription }}</MkInfo>
						<MkInfo warn>{{ i18n.ts.rolesThatCanBeUsedThisEmojiAsReactionPublicRoleWarn }}</MkInfo>
					</div>
				</MkFolder>
				<MkSwitch v-model="isSensitive">{{ i18n.ts.sensitive }}</MkSwitch>
				<MkSwitch v-model="localOnly">{{ i18n.ts.localOnly }}</MkSwitch>
				<MkButton v-if="emoji" danger @click="del()"><i class="ti ti-trash"></i> {{ i18n.ts.delete }}</MkButton>
			</div>
			<div v-else class="_gaps_m">
				<MkTextarea
					v-model="stickerPaste"
					:placeholder="i18n.ts.paste"
					:disabled="stickerProcessing || stickerUploading"
					@paste="onStickerPaste"
				>
					<template #label>{{ i18n.ts.paste }}</template>
				</MkTextarea>

				<MkInfo v-if="stickerProcessing">{{ i18n.ts.processing }}</MkInfo>

				<figure v-if="stickerPreviewUrl != null" :class="$style.stickerPreview">
					<img :src="stickerPreviewUrl" :alt="i18n.ts.image" :class="$style.stickerPreviewImage"/>
					<figcaption>{{ stickerDimensions }}</figcaption>
				</figure>

				<MkInput v-model="stickerFileName" :disabled="stickerProcessing || stickerUploading">
					<template #label>{{ i18n.ts.fileName }}</template>
				</MkInput>

				<MkButton
					primary
					rounded
					style="margin: 0 auto;"
					:disabled="!canUploadSticker"
					@click="uploadSticker"
				>
					<i class="ti ti-upload"></i> {{ stickerUploading ? i18n.ts.uploading : i18n.ts.upload }}
				</MkButton>
			</div>
		</div>
		<div v-if="tab === 'edit'" :class="$style.footer">
			<MkButton primary rounded style="margin: 0 auto;" @click="done"><i class="ti ti-check"></i> {{ props.emoji ? i18n.ts.update : i18n.ts.create }}</MkButton>
		</div>
	</div>
</MkWindow>
</template>

<script lang="ts" setup>
import { computed, onUnmounted, watch, ref, useTemplateRef } from 'vue';
import * as Misskey from 'misskey-js';
import MkWindow from '@/components/MkWindow.vue';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkTextarea from '@/components/MkTextarea.vue';
import MkInfo from '@/components/MkInfo.vue';
import MkFolder from '@/components/MkFolder.vue';
import MkTabs from '@/components/MkTabs.vue';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { i18n } from '@/i18n.js';
import { customEmojiCategories } from '@/custom-emojis.js';
import MkSwitch from '@/components/MkSwitch.vue';
import { selectFile, uploadFile } from '@/utility/drive.js';
import MkRolePreview from '@/components/MkRolePreview.vue';

const maxStickerSize = 480;

const props = defineProps<{
	emoji?: Misskey.entities.EmojiDetailed,
}>();

const emit = defineEmits<{
	(ev: 'done', v: { deleted?: boolean; updated?: Misskey.entities.EmojiDetailed; created?: Misskey.entities.EmojiDetailed }): void,
	(ev: 'closed'): void
}>();

const windowEl = useTemplateRef('windowEl');
const tab = ref<'edit' | 'sticker'>('edit');
const name = ref<string>(props.emoji ? props.emoji.name : '');
const category = ref<string>(props.emoji?.category ? props.emoji.category : '');
const aliases = ref<string>(props.emoji ? props.emoji.aliases.join(' ') : '');
const license = ref<string>(props.emoji?.license ? props.emoji.license : '');
const isSensitive = ref(props.emoji ? props.emoji.isSensitive : false);
const localOnly = ref(props.emoji ? props.emoji.localOnly : false);
const roleIdsThatCanBeUsedThisEmojiAsReaction = ref(props.emoji ? props.emoji.roleIdsThatCanBeUsedThisEmojiAsReaction : []);
const rolesThatCanBeUsedThisEmojiAsReaction = ref<Misskey.entities.Role[]>([]);
const file = ref<Misskey.entities.DriveFile>();
const stickerPaste = ref('');
const stickerFileName = ref('');
const stickerPng = ref<Blob>();
const stickerPreviewUrl = ref<string>();
const stickerDimensions = ref('');
const stickerProcessing = ref(false);
const stickerUploading = ref(false);
let stickerProcessId = 0;

watch(roleIdsThatCanBeUsedThisEmojiAsReaction, async () => {
	rolesThatCanBeUsedThisEmojiAsReaction.value = (await Promise.all(roleIdsThatCanBeUsedThisEmojiAsReaction.value.map((id) => misskeyApi('admin/roles/show', { roleId: id }).catch(() => null)))).filter(x => x != null);
}, { immediate: true });

const imgUrl = computed(() => file.value ? file.value.url : props.emoji ? props.emoji.url : null);
const canUploadSticker = computed(() => (
	stickerPng.value != null &&
	stickerFileName.value.trim() !== '' &&
	!stickerProcessing.value &&
	!stickerUploading.value
));

function setFile(value: Misskey.entities.DriveFile) {
	file.value = value;
	const candidate = value.name.replace(/\.(.+)$/, '');
	if (candidate.match(/^[a-z0-9_]+$/)) {
		name.value = candidate;
	}
}

async function changeImage(ev: PointerEvent) {
	const selectedFile = await selectFile({
		anchorElement: ev.currentTarget ?? ev.target,
		multiple: false,
	});
	setFile(selectedFile);
}

function clearStickerPreview() {
	if (stickerPreviewUrl.value != null) {
		URL.revokeObjectURL(stickerPreviewUrl.value);
	}
	stickerPreviewUrl.value = undefined;
	stickerDimensions.value = '';
	stickerPng.value = undefined;
}

function getContentBounds(pixels: Uint8ClampedArray, width: number, height: number) {
	let left = width;
	let top = height;
	let right = -1;
	let bottom = -1;

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (pixels[(y * width + x) * 4 + 3] === 0) continue;
			left = Math.min(left, x);
			top = Math.min(top, y);
			right = Math.max(right, x);
			bottom = Math.max(bottom, y);
		}
	}

	if (right === -1) throw new Error(i18n.ts.unableToProcess);
	return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(blob => {
			if (blob != null) {
				resolve(blob);
			} else {
				reject(new Error(i18n.ts.unableToProcess));
			}
		}, 'image/png');
	});
}

async function prepareSticker(source: File) {
	const processId = ++stickerProcessId;
	stickerProcessing.value = true;
	clearStickerPreview();

	const sourceUrl = URL.createObjectURL(source);
	try {
		const original = new Image();
		original.src = sourceUrl;
		await original.decode();

		const sourceCanvas = window.document.createElement('canvas');
		sourceCanvas.width = original.naturalWidth;
		sourceCanvas.height = original.naturalHeight;
		const sourceContext = sourceCanvas.getContext('2d');
		if (sourceContext == null) throw new Error(i18n.ts.unableToProcess);
		sourceContext.drawImage(original, 0, 0);

		const pixels = sourceContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
		const bounds = getContentBounds(pixels.data, sourceCanvas.width, sourceCanvas.height);
		const scale = Math.min(1, maxStickerSize / Math.max(bounds.width, bounds.height));

		const outputCanvas = window.document.createElement('canvas');
		outputCanvas.width = Math.max(1, Math.round(bounds.width * scale));
		outputCanvas.height = Math.max(1, Math.round(bounds.height * scale));
		const outputContext = outputCanvas.getContext('2d');
		if (outputContext == null) throw new Error(i18n.ts.unableToProcess);
		outputContext.imageSmoothingQuality = 'high';
		outputContext.drawImage(
			original,
			bounds.left,
			bounds.top,
			bounds.width,
			bounds.height,
			0,
			0,
			outputCanvas.width,
			outputCanvas.height,
		);

		const png = await canvasToBlob(outputCanvas);
		if (processId !== stickerProcessId) return;

		stickerPng.value = png;
		stickerPreviewUrl.value = URL.createObjectURL(png);
		stickerDimensions.value = i18n.tsx.imageDimensions({
			width: outputCanvas.width,
			height: outputCanvas.height,
		});
		stickerFileName.value = source.name.replace(/\.[^.]+$/, '');
	} catch {
		if (processId !== stickerProcessId) return;
		await os.alert({
			type: 'error',
			title: i18n.ts.unableToProcess,
			text: i18n.ts._imageEffector.failedToLoadImage,
		});
	} finally {
		URL.revokeObjectURL(sourceUrl);
		if (processId === stickerProcessId) {
			stickerProcessing.value = false;
		}
	}
}

function onStickerPaste(ev: ClipboardEvent) {
	ev.preventDefault();
	const itemFiles = Array.from(ev.clipboardData?.items ?? [])
		.filter(item => item.kind === 'file' && item.type.startsWith('image/'))
		.map(item => item.getAsFile())
		.filter((item): item is File => item != null);
	const clipboardFiles = Array.from(ev.clipboardData?.files ?? [])
		.filter(item => item.type.startsWith('image/'));
	const source = itemFiles[0] ?? clipboardFiles[0];

	stickerPaste.value = '';
	if (source == null) {
		os.alert({
			type: 'error',
			title: i18n.ts.unableToProcess,
			text: i18n.ts._watermarkEditor.driveFileTypeWarnDescription,
		});
		return;
	}

	prepareSticker(source);
}

async function uploadSticker() {
	if (!canUploadSticker.value || stickerPng.value == null) return;

	const baseName = stickerFileName.value.trim().replace(/\.png$/i, '').trim();
	if (baseName === '') return;

	stickerUploading.value = true;
	try {
		const { filePromise } = uploadFile(stickerPng.value, {
			name: `${baseName}.png`,
		});
		const uploadedFile = await filePromise;
		setFile(uploadedFile);
		os.toast(i18n.ts.done);
		tab.value = 'edit';
	} catch {
		// uploadFile がエラーダイアログを表示する
	} finally {
		stickerUploading.value = false;
	}
}

async function addRole() {
	const roles = await misskeyApi('admin/roles/list');
	const currentRoleIds = rolesThatCanBeUsedThisEmojiAsReaction.value.map(x => x.id);

	const { canceled, result: roleId } = await os.select({
		items: roles.filter(r => r.isPublic).filter(r => !currentRoleIds.includes(r.id)).map(r => ({ label: r.name, value: r.id })),
	});
	if (canceled || roleId == null) return;

	rolesThatCanBeUsedThisEmojiAsReaction.value.push(roles.find(r => r.id === roleId)!);
}

async function removeRole(role: Misskey.entities.RoleLite) {
	rolesThatCanBeUsedThisEmojiAsReaction.value = rolesThatCanBeUsedThisEmojiAsReaction.value.filter(x => x.id !== role.id);
}

async function done() {
	const params = {
		name: name.value,
		category: category.value === '' ? null : category.value,
		aliases: aliases.value.split(' ').filter(x => x !== ''),
		license: license.value === '' ? null : license.value,
		isSensitive: isSensitive.value,
		localOnly: localOnly.value,
		roleIdsThatCanBeUsedThisEmojiAsReaction: rolesThatCanBeUsedThisEmojiAsReaction.value.map(x => x.id),
		fileId: file.value ? file.value.id : undefined,
	} satisfies Misskey.entities.AdminEmojiUpdateRequest;

	if (props.emoji) {
		const emojiDetailed = {
			id: props.emoji.id,
			aliases: params.aliases,
			name: params.name,
			category: params.category,
			host: props.emoji.host,
			url: file.value ? file.value.url : props.emoji.url,
			license: params.license,
			isSensitive: params.isSensitive,
			localOnly: params.localOnly,
			roleIdsThatCanBeUsedThisEmojiAsReaction: params.roleIdsThatCanBeUsedThisEmojiAsReaction,
		} satisfies Misskey.entities.EmojiDetailed;

		await os.apiWithDialog('admin/emoji/update', {
			id: props.emoji.id,
			...params,
		});

		emit('done', {
			updated: emojiDetailed,
		});

		windowEl.value?.close();
	} else {
		if (params.fileId == null) return;

		const created = await os.apiWithDialog('admin/emoji/add', {
			...params,
			fileId: params.fileId, // TSを黙らすため
		});

		emit('done', {
			created: created,
		});

		windowEl.value?.close();
	}
}

async function del() {
	if (!props.emoji) return;
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.tsx.removeAreYouSure({ x: name.value }),
	});
	if (canceled) return;

	misskeyApi('admin/emoji/delete', {
		id: props.emoji.id,
	}).then(() => {
		emit('done', {
			deleted: true,
		});
		windowEl.value?.close();
	});
}

onUnmounted(() => {
	stickerProcessId++;
	clearStickerPreview();
});
</script>

<style lang="scss" module>
.imgs {
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
	justify-content: center;
}

.imgContainer {
	padding: 8px;
	border-radius: 6px;
}

.img {
	display: block;
	height: 64px;
	width: 64px;
	object-fit: contain;
}

.roleItem {
	display: flex;
}

.role {
	flex: 1;
}

.roleUnassign {
	width: 32px;
	height: 32px;
	margin-left: 8px;
	align-self: center;
}

.stickerPreview {
	display: grid;
	justify-items: center;
	gap: 8px;
	margin: 0;
}

.stickerPreviewImage {
	display: block;
	box-sizing: border-box;
	max-width: 100%;
	max-height: 240px;
	padding: 16px;
	background: repeating-conic-gradient(var(--MI_THEME-bg) 0 25%, var(--MI_THEME-divider) 0 50%) 50% / 20px 20px;
	border-radius: var(--MI-radius);
	object-fit: contain;
}

.footer {
	position: sticky;
	z-index: 10000;
	bottom: 0;
	left: 0;
	padding: 12px;
	border-top: solid 0.5px var(--MI_THEME-divider);
	background: color(from var(--MI_THEME-bg) srgb r g b / 0.5);
	-webkit-backdrop-filter: var(--MI-blur, blur(15px));
	backdrop-filter: var(--MI-blur, blur(15px));
}
</style>

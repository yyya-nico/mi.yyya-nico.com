<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<!--
	ノートの各パーツの並び順だけを決めるコンポーネント。
	CSSのorderで入れ替えるとフォーカス順や読み上げ順が見た目とずれるため、DOMの順序ごと切り替える。
-->
<template>
<template v-if="mediaFirst">
	<slot name="cw"></slot>
	<slot name="media"></slot>
	<slot name="footer"></slot>
	<slot name="body"></slot>
	<slot name="info"></slot>
	<slot name="reactions"></slot>
</template>
<template v-else>
	<slot name="cw"></slot>
	<slot name="body"></slot>
	<slot name="info"></slot>
	<slot name="reactions"></slot>
	<slot name="footer"></slot>
</template>
</template>

<script lang="ts" setup>
defineProps<{
	mediaFirst: boolean;
}>();
</script>

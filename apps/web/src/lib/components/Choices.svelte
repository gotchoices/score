<script lang="ts" generics="T extends string">
  let { label, value = $bindable(), options, onchange }: {
    label: string; value: T; options: { value: T; label: string }[]; onchange?: (value: T) => void;
  } = $props();
  const name = $props.id();
</script>

<fieldset class="choices">
  <legend>{label}</legend>
  {#each options as option (option.value)}
    <label>
      <input type="radio" {name} value={option.value} bind:group={value} onchange={() => onchange?.(option.value)} />
      <span>{option.label}</span>
    </label>
  {/each}
</fieldset>

<script lang="ts">
  // Placeholder until the first pages are generated from design/stories/web.
  import logo from '../../../../packages/resources/brand/logo.svg';
</script>

<svelte:head><title>Sereus Score</title></svelte:head>

<main>
  <img src={logo} alt="" width="108" height="105" />
  <h1>Sereus Score</h1>
</main>

<style>
  main {
    min-height: 100dvh;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 1rem;
  }
  h1 {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 600;
  }
</style>

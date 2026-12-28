<script lang="ts">
  import HomePage from './HomePage.svelte';
  import AppSession from './AppSession.svelte';
  import type { RailwaySystem } from './core/models/railway/railway_system';

  let view = $state<'home' | 'app'>('home');
  let session_key = $state(0);
  let initial_railway = $state.raw<RailwaySystem | null>(null);
  let filepath = $state<string | null>(null);
  let home_alert = $state<string | null>(null);

  function start_session(
    railway: RailwaySystem,
    new_filepath: string | null,
  ): void {
    initial_railway = railway;
    filepath = new_filepath;
    home_alert = null;
    view = 'app';
    session_key += 1;
  }

  function exit_session(message?: string): void {
    view = 'home';
    initial_railway = null;
    filepath = null;
    session_key += 1;
    if (message) {
      home_alert = message;
    }
  }
</script>

{#if view === 'home'}
  <HomePage
    alert={home_alert}
    on_dismiss_alert={() => (home_alert = null)}
    on_start={start_session}
  />
{:else if initial_railway !== null}
  {#key session_key}
    <AppSession
      {initial_railway}
      {filepath}
      on_exit={exit_session}
    />
  {/key}
{/if}

import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { restore_spa_redirect } from './lib/router';

const target = document.getElementById('app');
if (!target) {
  throw new Error('Missing #app mount target');
}

restore_spa_redirect();
mount(App, { target });

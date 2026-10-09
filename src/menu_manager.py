import pygame
from pygame._sdl2 import Window
from enum import Enum, auto
from shared.controllers.app_controller import AppController
from home_page_screen import HomePageScreen
from shared.ui.models.ui_controller import UIController
from core.config.config import Config
from PyQt6.QtWidgets import QApplication
import sys


class MenuView(Enum):
    HOME_PAGE = auto()
    SIMULATION_PAGE = auto()


class MenuManager:
    def __init__(self):
        pygame.init()
        
        self.qt_app = QApplication.instance() or QApplication(sys.argv)
        
        desktop_sizes = pygame.display.get_desktop_sizes()
        desktop_size = desktop_sizes[0] if desktop_sizes else (1280, 720)
        self.screen = pygame.display.set_mode(desktop_size)
        self._maximize_window()
        pygame.key.set_repeat(500, 50)  # 500ms initial delay, 50ms between repeats, important for backspace
        pygame.display.set_caption("Rail Simulator")
        pygame.display.set_icon(pygame.image.load("src/assets/icons/app.png"))
        self.clock = pygame.time.Clock()
        
        self._current_state = MenuView.HOME_PAGE
        self._states: dict[MenuView, UIController] = {
            MenuView.HOME_PAGE: HomePageScreen(self.screen, self._load_map),
            MenuView.SIMULATION_PAGE: None
        }
        
        if len(sys.argv) > 1:
            filepath = sys.argv[1]
            self._load_map(filepath)

    def _load_map(self, filepath: str | None = None):
        self._current_state = MenuView.SIMULATION_PAGE
        self._states[MenuView.SIMULATION_PAGE] = AppController(self.screen, self._exit_map, filepath)
        
    def _exit_map(self, message: str = None):
        self._current_state = MenuView.HOME_PAGE
        self._states[MenuView.SIMULATION_PAGE] = None
        if message:
            self._states[MenuView.HOME_PAGE].alert(message)

    def run(self):
        running = True
        while running:
            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    running = False
                    break
                self._states[self._current_state].dispatch_event(event)
            
            # Process Qt events without blocking (allows Qt windows to function)
            self.qt_app.processEvents()
            self._states[self._current_state].render()

            pygame.display.flip()
            self.clock.tick(Config.FPS)
            
            if self._current_state == MenuView.SIMULATION_PAGE:
                self._states[self._current_state].tick()

        pygame.quit()

    @staticmethod
    def _maximize_window():
        window = Window.from_display_module()
        window.resizable = True
        window.maximize()
        window.resizable = False

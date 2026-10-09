import pygame
import os
from core.config.color import Color
from core.config.config import Config
from core.models.geometry.position import Position
from shared.ui.utils.file_dialog import open_json_file
from typing import Callable

MAPS_FOLDER = Config.MAPS_FOLDER

class HomePageScreen:
    def __init__(self, screen: pygame.Surface, start_callback: Callable):
        self._screen = screen
        self._start_callback = start_callback
        self._font_title = pygame.font.SysFont("Arial", 54, bold=True)
        self._font_subtitle = pygame.font.SysFont("Arial", 22)
        self._font_section = pygame.font.SysFont("Arial", 28, bold=True)
        self._font_button = pygame.font.SysFont("Arial", 23, bold=True)
        self._font_map_button = pygame.font.SysFont("Arial", 23, bold=True)
        self._font_small = pygame.font.SysFont("Arial", 17)
        
        self._map_files = self._scan_maps_folder()
        
        screen_w, screen_h = screen.get_size()
        self._map_buttons: list[tuple[pygame.Rect, str, pygame.Surface]] = []
        self._sidebar_rect = pygame.Rect(40, 146, 320, screen_h - 186)
        content_left = self._sidebar_rect.right + 34
        content_right = screen_w - 40
        content_top = 146
        content_bottom = screen_h - 40
        content_width = content_right - content_left
        self._map_panel_rect = pygame.Rect(
            content_left,
            content_top,
            content_width,
            content_bottom - content_top,
        )

        inner_width = content_width - 64
        columns = max(2, min(4, inner_width // 300))
        map_button_width = (inner_width - (columns - 1) * 20) // columns
        map_button_height = 86
        map_button_h_spacing = 20
        map_button_v_spacing = 18
        grid_start_x = content_left + 32
        maps_start_y = content_top + 86
        self._map_scroll = 0
        self._map_view_rect = pygame.Rect(
            grid_start_x,
            maps_start_y,
            content_width - 64,
            content_bottom - maps_start_y - 24,
        )
        self._map_content_height = 0

        for i, (filename, filepath) in enumerate(self._map_files):
            row = i // columns
            col = i % columns
            x = grid_start_x + col * (map_button_width + map_button_h_spacing)
            y = maps_start_y + row * (map_button_height + map_button_v_spacing)
            button_rect = pygame.Rect(
                x,
                y,
                map_button_width,
                map_button_height
            )
            display_name = os.path.splitext(filename)[0].replace("_", " ").title()
            text_surface = self._font_map_button.render(display_name, True, Color.WHITE)
            self._map_buttons.append((button_rect, filepath, text_surface))
        rows = (len(self._map_files) + columns - 1) // columns
        self._map_content_height = rows * (map_button_height + map_button_v_spacing)
        
        action_width = self._sidebar_rect.width - 40
        action_left = self._sidebar_rect.left + 20
        self._new_button_rect = pygame.Rect(action_left, 250, action_width, 64)
        self._open_button_rect = pygame.Rect(action_left, 344, action_width, 64)
        
        self._title_text = self._font_title.render("Rail Simulator", True, (235, 242, 250))
        self._subtitle_text = self._font_subtitle.render(
            "Plan railway networks, build infrastructure, and run simulations.",
            True,
            (148, 166, 190),
        )
        self._new_text = self._font_button.render("Create new project", True, Color.WHITE)
        self._open_text = self._font_button.render("Open existing project", True, Color.WHITE)
        self._no_maps_text = self._font_map_button.render("No projects found", True, (148, 166, 190))
        self._your_maps_text = self._font_section.render("Recent projects", True, (235, 242, 250))
        self._new_hint_text = self._font_small.render("Start with an empty railway network", True, (148, 166, 190))
        self._open_hint_text = self._font_small.render("Load a saved JSON project", True, (148, 166, 190))
        
        quit_button_width = 320
        quit_button_height = 52
        quit_margin = 60
        self._quit_button_rect = pygame.Rect(
            self._sidebar_rect.left + 20,
            self._sidebar_rect.bottom - quit_button_height - 20,
            self._sidebar_rect.width - 40,
            quit_button_height
        )
        self._quit_text = self._font_small.render("Exit", True, (220, 228, 238))
        
        self._hovered_button: str | None = None
        self._selected_action: str | None = None
        self._selected_filepath: str | None = None
        
        self._alert_message: str | None = None
        self._alert_font = pygame.font.SysFont("Arial", 24)
        self._alert_title_font = pygame.font.SysFont("Arial", 32, bold=True)
        alert_width = 500
        alert_height = 200
        self._alert_rect = pygame.Rect(
            screen_w // 2 - alert_width // 2,
            screen_h // 2 - alert_height // 2,
            alert_width,
            alert_height,
        )
        self._alert_dismiss_text = self._alert_font.render("Click anywhere to dismiss", True, Color.GREY)
    
    def _scan_maps_folder(self) -> list[tuple[str, str]]:
        """Scan the maps folder and return list of (filename, filepath) tuples."""
        map_files = []
        if os.path.exists(MAPS_FOLDER) and os.path.isdir(MAPS_FOLDER):
            for filename in sorted(os.listdir(MAPS_FOLDER)):
                if filename.endswith(".json"):
                    filepath = os.path.join(MAPS_FOLDER, filename)
                    map_files.append((filename, filepath))
        return map_files
    
    def dispatch_event(self, pygame_event: pygame.event) -> str | None:
        if self._alert_message is not None:
            if pygame_event.type == pygame.MOUSEBUTTONUP and pygame_event.button == 1:
                self._alert_message = None
            elif pygame_event.type == pygame.KEYDOWN:
                self._alert_message = None
            return None
        
        if pygame_event.type == pygame.MOUSEMOTION:
            mouse_pos = Position(*pygame.mouse.get_pos())
            if self._new_button_rect.collidepoint(mouse_pos.x, mouse_pos.y):
                self._hovered_button = "new"
            elif self._open_button_rect.collidepoint(mouse_pos.x, mouse_pos.y):
                self._hovered_button = "open"
            elif self._quit_button_rect.collidepoint(mouse_pos.x, mouse_pos.y):
                self._hovered_button = "quit"
            else:
                self._hovered_button = None
                for i, (rect, filepath, _) in enumerate(self._map_buttons):
                    if rect.collidepoint(mouse_pos.x, mouse_pos.y):
                        self._hovered_button = f"map_{i}"
                        break

        if pygame_event.type == pygame.MOUSEWHEEL:
            self._scroll_maps(pygame_event.y)
        
        if pygame_event.type == pygame.MOUSEBUTTONUP and pygame_event.button == 1:
            mouse_pos = Position(*pygame.mouse.get_pos())
            if self._new_button_rect.collidepoint(mouse_pos.x, mouse_pos.y):
                self._start_callback(None)
                
            elif self._open_button_rect.collidepoint(mouse_pos.x, mouse_pos.y):
                filepath = self._open_file_dialog()
                if filepath:
                    self._start_callback(filepath)
            
            elif self._quit_button_rect.collidepoint(mouse_pos.x, mouse_pos.y):
                pygame.quit()
                raise SystemExit()
            
            else:
                for rect, filepath, _ in self._map_buttons:
                    if rect.collidepoint(mouse_pos.x, mouse_pos.y):
                        self._start_callback(filepath)
                        break
                    
    
    def _open_file_dialog(self) -> str | None:
        """Open file dialog to select a railway file."""
        return open_json_file("Open Railway...")

    def _scroll_maps(self, direction: int) -> None:
        max_scroll = max(0, self._map_content_height - self._map_view_rect.height)
        old_scroll = self._map_scroll
        self._map_scroll = max(0, min(max_scroll, self._map_scroll - direction * 30))
        delta = old_scroll - self._map_scroll
        for index, (rect, filepath, text_surface) in enumerate(self._map_buttons):
            self._map_buttons[index] = (
                rect.move(0, delta),
                filepath,
                text_surface,
            )
    
    
    def render(self):
        """Render the main menu."""
        self._screen.fill((14, 21, 33))
        
        screen_w, screen_h = self._screen.get_size()
        
        pygame.draw.rect(self._screen, (20, 30, 46), (0, 0, screen_w, 126))
        pygame.draw.line(self._screen, (44, 174, 180), (60, 124), (screen_w - 60, 124), 2)

        title_rect = self._title_text.get_rect(topleft=(60, 30))
        self._screen.blit(self._title_text, title_rect)
        subtitle_rect = self._subtitle_text.get_rect(topleft=(64, 92))
        self._screen.blit(self._subtitle_text, subtitle_rect)
        
        pygame.draw.rect(self._screen, (20, 30, 46), self._sidebar_rect, border_radius=18)
        pygame.draw.rect(self._screen, (20, 30, 46), self._map_panel_rect, border_radius=18)

        your_maps_rect = self._your_maps_text.get_rect(
            topleft=(self._map_panel_rect.left + 32, self._map_panel_rect.top + 28)
        )
        self._screen.blit(self._your_maps_text, your_maps_rect)
        count_text = self._font_small.render(f"{len(self._map_files)} available", True, (120, 142, 166))
        self._screen.blit(count_text, (self._map_panel_rect.left + 32, self._map_panel_rect.top + 64))
        if self._map_content_height > self._map_view_rect.height:
            scroll_hint = self._font_small.render("Scroll to browse all projects", True, (120, 142, 166))
            self._screen.blit(
                scroll_hint,
                scroll_hint.get_rect(
                    top=self._map_panel_rect.top + 36,
                    right=self._map_panel_rect.right - 32,
                ),
            )

        action_title = self._font_section.render("Start a project", True, (235, 242, 250))
        self._screen.blit(action_title, (72, 178))
        
        if self._map_buttons:
            previous_clip = self._screen.get_clip()
            self._screen.set_clip(self._map_view_rect)
            for i, (rect, filepath, text_surface) in enumerate(self._map_buttons):
                self._draw_map_card(rect, text_surface, i, self._hovered_button == f"map_{i}")
            self._screen.set_clip(previous_clip)
        else:
            no_maps_rect = self._no_maps_text.get_rect(center=self._map_view_rect.center)
            self._screen.blit(self._no_maps_text, no_maps_rect)
        
        self._draw_button(self._new_button_rect, self._new_text, self._hovered_button == "new", (34, 150, 154))
        self._screen.blit(
            self._new_hint_text,
            self._new_hint_text.get_rect(centerx=self._new_button_rect.centerx, top=self._new_button_rect.bottom + 10),
        )
        self._draw_button(self._open_button_rect, self._open_text, self._hovered_button == "open", (40, 54, 76))
        self._screen.blit(
            self._open_hint_text,
            self._open_hint_text.get_rect(centerx=self._open_button_rect.centerx, top=self._open_button_rect.bottom + 10),
        )
        
        self._draw_button(self._quit_button_rect, self._quit_text, self._hovered_button == "quit", (35, 45, 61))
        
        if self._alert_message:
            self._draw_alert()
    
    def _draw_button(self, rect: pygame.Rect, text_surface: pygame.Surface, hovered: bool, bg_color: tuple[int, int, int] | None = None, border_color: tuple[int, int, int] | None = None):
        """Draw a menu button."""
        if bg_color is None:
            fill_color = (43, 58, 78) if hovered else (29, 41, 59)
        else:
            fill_color = self._adjust_color(bg_color, 1.1) if hovered else bg_color
        pygame.draw.rect(self._screen, (10, 16, 25), rect.move(0, 4), border_radius=12)
        pygame.draw.rect(self._screen, fill_color, rect, border_radius=12)
        
        bcolor = border_color if border_color is not None else ((115, 224, 220) if hovered else (67, 86, 112))
        pygame.draw.rect(self._screen, bcolor, rect, 2, border_radius=12)
        
        text_rect = text_surface.get_rect(center=rect.center)
        self._screen.blit(text_surface, text_rect)

    def _draw_map_card(
        self,
        rect: pygame.Rect,
        text_surface: pygame.Surface,
        index: int,
        hovered: bool,
    ) -> None:
        fill_color = (35, 51, 72) if hovered else (28, 41, 59)
        border_color = (92, 205, 204) if hovered else (54, 77, 103)
        pygame.draw.rect(self._screen, (10, 16, 25), rect.move(0, 4), border_radius=12)
        pygame.draw.rect(self._screen, fill_color, rect, border_radius=12)
        pygame.draw.rect(self._screen, border_color, rect, 2, border_radius=12)
        pygame.draw.rect(self._screen, (44, 174, 180), (rect.left, rect.top, 6, rect.height), border_radius=4)

        badge = pygame.Rect(rect.left + 20, rect.centery - 18, 36, 36)
        pygame.draw.circle(self._screen, (44, 174, 180), badge.center, 18)
        number = self._font_small.render(str(index + 1), True, (14, 31, 42))
        self._screen.blit(number, number.get_rect(center=badge.center))
        self._screen.blit(text_surface, text_surface.get_rect(midleft=(rect.left + 76, rect.centery)))

    @staticmethod
    def _adjust_color(color: tuple[int, int, int], factor: float) -> tuple[int, int, int]:
        r, g, b = color
        r = max(0, min(255, int(r * factor)))
        g = max(0, min(255, int(g * factor)))
        b = max(0, min(255, int(b * factor)))
        return (r, g, b)
    
    def _draw_alert(self):
        """Draw the alert overlay."""
        screen_w, screen_h = self._screen.get_size()
        
        overlay = pygame.Surface((screen_w, screen_h), pygame.SRCALPHA)
        overlay.fill((0, 0, 0, 180))
        self._screen.blit(overlay, (0, 0))
        
        pygame.draw.rect(self._screen, Color.BLACK, self._alert_rect, border_radius=15)
        pygame.draw.rect(self._screen, Color.WHITE, self._alert_rect, 3, border_radius=15)
        
        title_surface = self._alert_title_font.render("Notice", True, Color.WHITE)
        title_rect = title_surface.get_rect(centerx=self._alert_rect.centerx, top=self._alert_rect.top + 20)
        self._screen.blit(title_surface, title_rect)
        
        message_surface = self._alert_font.render(self._alert_message, True, Color.WHITE)
        message_rect = message_surface.get_rect(center=self._alert_rect.center)
        self._screen.blit(message_surface, message_rect)
        
        dismiss_rect = self._alert_dismiss_text.get_rect(centerx=self._alert_rect.centerx, bottom=self._alert_rect.bottom - 15)
        self._screen.blit(self._alert_dismiss_text, dismiss_rect)
        
        
    def tick(self):
        pass
    
    def alert(self, message: str):
        """Display an alert message overlay on the main menu."""
        self._alert_message = message
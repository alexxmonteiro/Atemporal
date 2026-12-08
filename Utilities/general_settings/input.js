function keyPressed() {
  if (!audioState.unlocked) {
    unlockAudio();
    return;
  }

  if (gameState === GameState.TITLE) {
    handleTitleInput();
    return;
  }

  if (gameState === GameState.GAME_OVER) {
    if (isLetterKey('r')) requestGameOverRetry();
    return;
  }

  if (gameState === GameState.ENDING) {
    handleEndingInput();
    return;
  }

  if (gameState === GameState.DOOR_CUTSCENE) return;

  if (isEscapeKey() && handleBattleEscape()) return;

  if (gameState === GameState.BATTLE) {
    handleBattleInput();
    return;
  }

  if (isLetterKey('q')) {
    if (gameState === GameState.PLAYING) {
      openMainMenu();
    } else if (
      gameState === GameState.MENU_MAIN ||
      gameState === GameState.INVENTORY ||
      gameState === GameState.COMPANIONS
    ) {
      gameState = GameState.PLAYING;
    }
    return;
  }

  if (gameState === GameState.PLAYING) {
    if (isLetterKey('e')) tryInteract();
    return;
  }

  if (gameState === GameState.MENU_MAIN) {
    handleMainMenuInput();
  } else if (gameState === GameState.INVENTORY || gameState === GameState.COMPANIONS) {
    handleListMenuInput();
  }
}

function openMainMenu() {
  gameState = GameState.MENU_MAIN;
  menu.selectedIndex = 0;
}

function findCollectable(pickups) {
  return pickups.find(pickup => !pickup.collected && pickup.checkCollision(mainCharacter));
}

function tryUnlockDoor(door) {
  const keyIndex = inventory.findIndex(
    item => item.effectType === ItemEffect.KEY && item.lockId === door.lockId
  );

  if (keyIndex === -1) {
    showNotice("A porta está trancada. Encontre a chave certa para abri-la.");
    return;
  }

  const [usedKey] = inventory.splice(keyIndex, 1);
  door.unlock(true);
  unlockedLocks.add(door.lockId);
  rebuildCollisionBodies();
  showNotice(`Você usou ${usedKey.name} e destrancou a porta!`, true);
}

function interactWithDoor(door) {
  if (door.type === DoorType.LOCKED) {
    tryUnlockDoor(door);
  } else if (door.type === DoorType.INTERACT || door.isVent) {
    startDoorCutscene(door);
  } else {
    changeLevel(door.direction);
  }
}

function collectCompanionPickup(pickup) {
  pickup.collected = true;
  companions.push(pickup.toCompanion());
  showNotice(`Você recrutou o companheiro ${pickup.name}!`, true);
}

function collectItemPickup(pickup) {
  pickup.collected = true;
  inventory.push(pickup.toItem());

  if (pickup.effectType === ItemEffect.KEY) {
    showNotice(`Você encontrou ${pickup.name}.`, true);
  } else {
    showNotice(`Você coletou ${pickup.name}.`, true);
  }
}

function tryInteract() {
  const door = doors.find(d => d.checkInteraction(mainCharacter));
  if (door) {
    interactWithDoor(door);
    return;
  }

  const companionPickup = findCollectable(companionPickups);
  if (companionPickup) {
    collectCompanionPickup(companionPickup);
    return;
  }

  const itemPickup = findCollectable(itemPickups);
  if (itemPickup) {
    collectItemPickup(itemPickup);
  }
}

function handleMainMenuInput() {
  const delta = getNavigationDelta();

  if (delta !== 0) {
    menu.selectedIndex = wrapIndex(menu.selectedIndex, delta, MENU_OPTIONS.length);
    return;
  }

  if (!isEnterPressed()) return;

  if (menu.selectedIndex === 0) {
    gameState = GameState.INVENTORY;
    menu.subIndex = 0;
  } else if (menu.selectedIndex === 1) {
    gameState = GameState.COMPANIONS;
    menu.subIndex = 0;
  } else if (menu.selectedIndex === 2) {
    gameState = GameState.PLAYING;
  }
}

function useInventoryItem(index) {
  if (!applyItemEffect(inventory[index])) {
    showNotice("Este item não pode ser usado aqui.");
    return;
  }

  inventory.splice(index, 1);
  menu.subIndex = clampIndexAfterRemoval(menu.subIndex, inventory.length);
}

function toggleCompanionEquipped(index) {
  companions[index].equipped = !companions[index].equipped;
}

function handleListMenuInput() {
  const isInventory = gameState === GameState.INVENTORY;
  const list = isInventory ? inventory : companions;
  const delta = getNavigationDelta();

  if (delta !== 0) {
    if (list.length > 0) menu.subIndex = wrapIndex(menu.subIndex, delta, list.length);
  } else if (isEnterPressed() && list.length > 0) {
    if (isInventory) useInventoryItem(menu.subIndex);
    else toggleCompanionEquipped(menu.subIndex);
  } else if (isBackKey()) {
    gameState = GameState.MENU_MAIN;
  }
}
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/features/profile/profile_gate.dart';
import 'package:scorenow_mobile/features/shell/customer_tab_bar.dart';

class CustomerShell extends StatefulWidget {
  const CustomerShell({super.key, required this.navigationShell});

  final StatefulNavigationShell navigationShell;

  @override
  State<CustomerShell> createState() => _CustomerShellState();
}

class _CustomerShellState extends State<CustomerShell> with SingleTickerProviderStateMixin {
  late AnimationController _transitionController;
  int _previousIndex = 0;

  @override
  void initState() {
    super.initState();
    _transitionController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 300),
    );
    _transitionController.forward();
  }

  @override
  void didUpdateWidget(CustomerShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.navigationShell.currentIndex != _previousIndex) {
      _transitionController.reset();
      _transitionController.forward();
      _previousIndex = widget.navigationShell.currentIndex;
    }
  }

  @override
  void dispose() {
    _transitionController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ProfileGate(
      child: Scaffold(
        body: FadeTransition(
          opacity: Tween<double>(begin: 0.95, end: 1.0).animate(
            CurvedAnimation(parent: _transitionController, curve: Curves.easeOut),
          ),
          child: SlideTransition(
            position: Tween<Offset>(begin: const Offset(0.02, 0), end: Offset.zero).animate(
              CurvedAnimation(parent: _transitionController, curve: Curves.easeOut),
            ),
            child: widget.navigationShell,
          ),
        ),
        bottomNavigationBar: CustomerTabBar(
          currentIndex: widget.navigationShell.currentIndex,
          onTap: (index) => widget.navigationShell.goBranch(
            index,
            initialLocation: index == widget.navigationShell.currentIndex,
          ),
        ),
      ),
    );
  }
}

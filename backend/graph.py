from langgraph.graph import StateGraph, START, END
from langgraph.checkpoint.memory import MemorySaver

from state import ArtifactState
from agents import (
    agent_1_ingestion_and_novelty,
    agent_2_combinatorial_planner,
    agent_3_code_synthesizer,
    agent_4_self_healing_sandbox,
    agent_5_validity_auditor_and_publisher,
)


def build_paper2push_graph():
    builder = StateGraph(ArtifactState)

    builder.add_node("agent_1_ingestion", agent_1_ingestion_and_novelty)
    builder.add_node("agent_2_planner", agent_2_combinatorial_planner)
    builder.add_node("agent_3_synthesizer", agent_3_code_synthesizer)
    builder.add_node("agent_4_sandbox", agent_4_self_healing_sandbox)
    builder.add_node("agent_5_auditor", agent_5_validity_auditor_and_publisher)

    builder.add_edge(START, "agent_1_ingestion")
    builder.add_edge("agent_1_ingestion", "agent_2_planner")
    builder.add_edge("agent_2_planner", "agent_3_synthesizer")
    builder.add_edge("agent_3_synthesizer", "agent_4_sandbox")
    builder.add_edge("agent_4_sandbox", "agent_5_auditor")
    builder.add_edge("agent_5_auditor", END)

    checkpointer = MemorySaver()
    graph = builder.compile(
        checkpointer=checkpointer,
        interrupt_before=["agent_3_synthesizer"]
    )
    return graph
